const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { hashPassword } = require('../utils/security');

// Configure isolated test environment BEFORE importing app
process.env.NODE_ENV = 'test';
process.env.DISABLE_RATE_LIMIT = 'true';
process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-characters-long';
process.env.ADMIN_USERNAME = 'testadmin';
process.env.ADMIN_PASSWORD_HASH = hashPassword('CorrectHorseBattery!9');
delete process.env.ADMIN_PASSWORD;

const { app } = require('../index');

let server;
let baseUrl;
let adminToken;
let origReadyStateDescriptor;

function makePngBlob() {
  const bytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  return new Blob([bytes], { type: 'image/png' });
}

describe('CampusFind API security, validation & error handling', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // Simulate connected DB state for route-level validation tests (no real DB writes!)
    origReadyStateDescriptor = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => 1,
    });
  });

  after(async () => {
    if (origReadyStateDescriptor) {
      Object.defineProperty(mongoose.connection, 'readyState', origReadyStateDescriptor);
    } else {
      delete mongoose.connection.readyState;
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/api/status`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('x-powered-by'), null);
    const body = await res.json();
    assert.equal(body.database, 'connected');
  });

  it('returns clean JSON 404 on unknown API routes and 400 on malformed JSON', async () => {
    const notFound = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
    assert.equal(notFound.status, 404);
    const nfBody = await notFound.json();
    assert.equal(nfBody.status, 'fail');

    const badJson = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"username": broken',
    });
    assert.equal(badJson.status, 400);
    const bjBody = await badJson.json();
    assert.equal(bjBody.message, 'Malformed JSON request body.');
  });

  it('rejects invalid admin credentials and accepts valid scrypt-hashed credentials', async () => {
    const bad = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'testadmin', password: 'wrong' }),
    });
    assert.equal(bad.status, 401);

    const good = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'testadmin', password: 'CorrectHorseBattery!9' }),
    });
    assert.equal(good.status, 200);
    const body = await good.json();
    assert.equal(body.status, 'success');
    assert.ok(body.token);
    adminToken = body.token;
  });

  it('fails closed when admin auth env vars are missing', async () => {
    const prevHash = process.env.ADMIN_PASSWORD_HASH;
    const prevPlain = process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD_HASH;
    delete process.env.ADMIN_PASSWORD;
    try {
      const res = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'password123' }),
      });
      assert.equal(res.status, 500);
    } finally {
      if (prevHash !== undefined) process.env.ADMIN_PASSWORD_HASH = prevHash;
      if (prevPlain !== undefined) process.env.ADMIN_PASSWORD = prevPlain;
    }
  });

  it('protects all admin endpoints against missing, invalid, and expired tokens', async () => {
    const expired = jwt.sign(
      { adminId: 'testadmin', role: 'admin' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-1s' }
    );
    const wrongRole = jwt.sign(
      { adminId: 'student1', role: 'student' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' }
    );

    const endpoints = [
      { method: 'GET', path: '/api/admin/session' },
      { method: 'GET', path: '/api/admin/lost-reports' },
      { method: 'GET', path: '/api/admin/found-queries' },
      { method: 'GET', path: '/api/admin/metrics' },
      { method: 'GET', path: '/api/admin/media/item-123.png' },
      { method: 'POST', path: '/api/admin/resolve' },
    ];

    for (const ep of endpoints) {
      const rNoToken = await fetch(`${baseUrl}${ep.path}`, { method: ep.method });
      assert.equal(rNoToken.status, 401, `${ep.method} ${ep.path} must reject missing token`);

      const rExpired = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: { Authorization: `Bearer ${expired}` },
      });
      assert.equal(rExpired.status, 401, `${ep.method} ${ep.path} must reject expired token`);

      const rWrongRole = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: { Authorization: `Bearer ${wrongRole}` },
      });
      assert.equal(rWrongRole.status, 401, `${ep.method} ${ep.path} must reject non-admin role`);
    }

    const okSession = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(okSession.status, 200);
  });

  it('rejects path traversal on protected media route', async () => {
    const res = await fetch(`${baseUrl}/api/admin/media/..%2Fpackage.json`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 400);
  });

  it('validates resolve payload strictly (missing fields & invalid ObjectIds)', async () => {
    const missing = await fetch(`${baseUrl}/api/admin/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ lostReportId: '507f1f77bcf86cd799439011' }),
    });
    assert.equal(missing.status, 400);

    const invalidId = await fetch(`${baseUrl}/api/admin/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        lostReportId: 'not-an-id',
        foundQueryId: '507f1f77bcf86cd799439012',
        resolvedCategory: 'Electronics',
      }),
    });
    assert.equal(invalidId.status, 400);

    const invalidNested = await fetch(`${baseUrl}/api/admin/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        lostReportId: {
          lostReportId: 'still-invalid',
          foundQueryId: '507f1f77bcf86cd799439012',
          resolvedCategory: 'Keys',
        },
      }),
    });
    assert.equal(invalidNested.status, 400);
  });

  it('rejects invalid lost report submissions and spoofed image files', async () => {
    const form = new FormData();
    form.append('studentName', 'Synthetic Student');
    form.append('studentRollNumber', '99XX001');
    form.append('studentEmail', 'invalid-email');
    form.append('studentPhone', '123');
    form.append('itemName', 'Synthetic Keys');
    form.append('itemCategory', 'InvalidCategory');
    form.append('itemCharacteristics', 'Brass key');
    form.append('approxLostTime', new Date(Date.now() + 7 * 86400 * 1000).toISOString());
    form.append('approxLostLocation', 'Library');

    const res = await fetch(`${baseUrl}/api/reports/lost`, {
      method: 'POST',
      body: form,
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(Array.isArray(body.errors) && body.errors.length >= 4);

    // Spoofed PNG (HTML bytes with image/png header)
    const spoofForm = new FormData();
    spoofForm.append('studentName', 'Synthetic Student');
    spoofForm.append('studentRollNumber', '99XX001');
    spoofForm.append('studentEmail', 'synthetic@example.edu');
    spoofForm.append('studentPhone', '+91 99999 88888');
    spoofForm.append('itemName', 'Synthetic Bag');
    spoofForm.append('itemCategory', 'Bags & Wallets');
    spoofForm.append('itemCharacteristics', 'Canvas tote');
    spoofForm.append('approxLostTime', new Date().toISOString());
    spoofForm.append('approxLostLocation', 'Block A');
    spoofForm.append('itemImage', new Blob(['<html>fake</html>'], { type: 'image/png' }), 'evil.png');

    const spoofRes = await fetch(`${baseUrl}/api/reports/lost`, {
      method: 'POST',
      body: spoofForm,
    });
    assert.equal(spoofRes.status, 400);
    const spoofBody = await spoofRes.json();
    assert.match(spoofBody.message, /not a valid PNG, JPEG, or WebP/i);
  });

  it('requires itemImage on found registration and rejects non-image types', async () => {
    const missingImg = new FormData();
    missingImg.append('name', 'Synthetic Finder');
    missingImg.append('rollNumber', '99XX002');
    missingImg.append('email', 'finder@example.edu');
    missingImg.append('phone', '+91 99999 77777');
    missingImg.append('itemName', 'Synthetic Watch');
    missingImg.append('category', 'Accessories & Jewellery');
    missingImg.append('characteristics', 'Steel strap');
    missingImg.append('location', 'Canteen');

    const res = await fetch(`${baseUrl}/api/reports/found`, {
      method: 'POST',
      body: missingImg,
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.message, /Found item image is required/i);

    const badMime = new FormData();
    badMime.append('itemImage', new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'doc.pdf');
    const res2 = await fetch(`${baseUrl}/api/reports/found`, {
      method: 'POST',
      body: badMime,
    });
    assert.equal(res2.status, 400);
    const body2 = await res2.json();
    assert.match(body2.message, /Invalid file type/i);
  });

  it('accepts valid PNG signature past upload filter before hitting missing fields', async () => {
    const form = new FormData();
    form.append('itemImage', makePngBlob(), 'valid.png');
    const res = await fetch(`${baseUrl}/api/reports/found`, {
      method: 'POST',
      body: form,
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.message, /Full name is required/i);
  });

  it('validates /api/otp/request and /api/otp/verify inputs and fails closed without email provider', async () => {
    const badEmail = await fetch(`${baseUrl}/api/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', purpose: 'lost' }),
    });
    assert.equal(badEmail.status, 400);

    const badPurpose = await fetch(`${baseUrl}/api/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@campus.edu', purpose: 'admin' }),
    });
    assert.equal(badPurpose.status, 400);

    const prevResend = process.env.RESEND_API_KEY;
    const prevSmtp = process.env.SMTP_HOST;
    const prevDev = process.env.OTP_DEV_MODE;
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    delete process.env.OTP_DEV_MODE;
    try {
      const noProvider = await fetch(`${baseUrl}/api/otp/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'student@campus.edu', purpose: 'lost' }),
      });
      assert.equal(noProvider.status, 503);
    } finally {
      if (prevResend !== undefined) process.env.RESEND_API_KEY = prevResend;
      if (prevSmtp !== undefined) process.env.SMTP_HOST = prevSmtp;
      if (prevDev !== undefined) process.env.OTP_DEV_MODE = prevDev;
    }

    const badCode = await fetch(`${baseUrl}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@campus.edu', purpose: 'lost', code: '12ab' }),
    });
    assert.equal(badCode.status, 400);
  });

  it('rejects lost and found submissions without a matching emailVerificationToken', async () => {
    const lostNoToken = new FormData();
    lostNoToken.append('studentName', 'Synthetic Student');
    lostNoToken.append('studentRollNumber', '99XX001');
    lostNoToken.append('studentEmail', 'synthetic@example.edu');
    lostNoToken.append('studentPhone', '+91 99999 88888');
    lostNoToken.append('itemName', 'Synthetic Notebook');
    lostNoToken.append('itemCategory', 'Books & Stationery');
    lostNoToken.append('itemCharacteristics', 'Spiral blue cover');
    lostNoToken.append('approxLostTime', new Date().toISOString());
    lostNoToken.append('approxLostLocation', 'Library');

    const r1 = await fetch(`${baseUrl}/api/reports/lost`, { method: 'POST', body: lostNoToken });
    assert.equal(r1.status, 403);
    const b1 = await r1.json();
    assert.match(b1.message, /OTP verification is required/i);

    // Wrong email inside signed token must be rejected
    const wrongEmailToken = jwt.sign(
      { type: 'email_otp_verified', email: 'other@example.edu', purpose: 'lost', jti: 'test-jti-1' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '5m' }
    );
    lostNoToken.append('emailVerificationToken', wrongEmailToken);
    const r2 = await fetch(`${baseUrl}/api/reports/lost`, { method: 'POST', body: lostNoToken });
    assert.equal(r2.status, 403);
    const b2 = await r2.json();
    assert.match(b2.message, /does not match/i);

    // Found endpoint must reject wrong-purpose ('lost') token
    const lostPurposeToken = jwt.sign(
      { type: 'email_otp_verified', email: 'finder@example.edu', purpose: 'lost', jti: 'test-jti-2' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '5m' }
    );
    const foundForm = new FormData();
    foundForm.append('name', 'Synthetic Finder');
    foundForm.append('rollNumber', '99XX002');
    foundForm.append('email', 'finder@example.edu');
    foundForm.append('phone', '+91 99999 77777');
    foundForm.append('itemName', 'Synthetic Watch');
    foundForm.append('category', 'Accessories & Jewellery');
    foundForm.append('characteristics', 'Steel strap');
    foundForm.append('location', 'Canteen');
    foundForm.append('itemImage', makePngBlob(), 'watch.png');
    foundForm.append('emailVerificationToken', lostPurposeToken);

    const r3 = await fetch(`${baseUrl}/api/reports/found`, { method: 'POST', body: foundForm });
    assert.equal(r3.status, 403);
    const b3 = await r3.json();
    assert.match(b3.message, /does not match/i);
  });
});
