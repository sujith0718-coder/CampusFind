const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  generateReferenceNumber,
  safeStringEqual,
  hashPassword,
  verifyAdminPassword,
  isSafeFilename,
  resolveSafeUploadPath,
  detectImageTypeFromMagicBytes,
  escapeRegex,
  createAuditDigest,
  supportsTransactions,
  safeUnlinkMedia,
} = require('../utils/security');

describe('Security & utility helpers', () => {
  it('generates distinct formatted reference numbers for lost and found', () => {
    const lostRef = generateReferenceNumber('lost');
    const foundRef = generateReferenceNumber('found');
    assert.match(lostRef, /^CF-L-\d{2}[0-9A-F]{6}$/);
    assert.match(foundRef, /^CF-F-\d{2}[0-9A-F]{6}$/);
    assert.notEqual(lostRef, generateReferenceNumber('lost'));
  });

  it('compares strings in constant time safely', () => {
    assert.equal(safeStringEqual('secret', 'secret'), true);
    assert.equal(safeStringEqual('secret', 'secret2'), false);
    assert.equal(safeStringEqual('secret', null), false);
    assert.equal(safeStringEqual('', ''), true);
  });

  it('hashes and verifies admin passwords via scrypt', () => {
    const hash = hashPassword('StrongCampus!Pass99');
    assert.ok(hash.startsWith('scrypt:'));
    assert.deepEqual(
      verifyAdminPassword('StrongCampus!Pass99', { passwordHash: hash }),
      { configured: true, valid: true }
    );
    assert.deepEqual(
      verifyAdminPassword('WrongPass', { passwordHash: hash }),
      { configured: true, valid: false }
    );
  });

  it('fails closed when no password or hash is configured', () => {
    assert.deepEqual(
      verifyAdminPassword('password123', { passwordHash: '', plainPassword: '' }),
      { configured: false, valid: false }
    );
  });

  it('blocks path traversal filenames and resolves strictly inside uploadDir', () => {
    const base = path.join(os.tmpdir(), 'campusfind-test-uploads');
    assert.equal(isSafeFilename('item-12345.png'), true);
    assert.equal(isSafeFilename('../secret.env'), false);
    assert.equal(isSafeFilename('sub/file.png'), false);
    assert.equal(isSafeFilename('sub\\file.png'), false);
    assert.equal(isSafeFilename('file\0.png'), false);
    assert.equal(resolveSafeUploadPath(base, '../../etc/passwd'), null);
    assert.equal(
      resolveSafeUploadPath(base, 'item-123.png'),
      path.resolve(base, 'item-123.png')
    );
  });

  it('validates image magic bytes accurately and rejects spoofed files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-magic-'));
    try {
      const pngPath = path.join(tmpDir, 'valid.png');
      fs.writeFileSync(pngPath, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]));
      assert.equal(detectImageTypeFromMagicBytes(pngPath), 'image/png');

      const jpgPath = path.join(tmpDir, 'valid.jpg');
      fs.writeFileSync(jpgPath, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]));
      assert.equal(detectImageTypeFromMagicBytes(jpgPath), 'image/jpeg');

      const webpPath = path.join(tmpDir, 'valid.webp');
      const webpBuf = Buffer.alloc(12);
      webpBuf.write('RIFF', 0, 'ascii');
      webpBuf.write('WEBP', 8, 'ascii');
      fs.writeFileSync(webpPath, webpBuf);
      assert.equal(detectImageTypeFromMagicBytes(webpPath), 'image/webp');

      const fakeSvgPath = path.join(tmpDir, 'spoof.png');
      fs.writeFileSync(fakeSvgPath, Buffer.from('<svg><script>alert(1)</script></svg>'));
      assert.equal(detectImageTypeFromMagicBytes(fakeSvgPath), null);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('detects MongoDB Atlas ReplicaSetWithPrimary topology accurately', () => {
    assert.equal(
      supportsTransactions({ connection: { client: { topology: { description: { type: 'ReplicaSetWithPrimary' } } } } }),
      true
    );
    assert.equal(
      supportsTransactions({ connection: { client: { topology: { description: { type: 'Sharded' } } } } }),
      true
    );
    assert.equal(
      supportsTransactions({ connection: { client: { topology: { description: { type: 'Single' } } } } }),
      false
    );
  });

  it('handles safeUnlinkMedia for existing, missing, and traversal paths', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-unlink-'));
    try {
      const validFile = path.join(tmpDir, 'item-abc.png');
      fs.writeFileSync(validFile, 'test');

      const delRes = safeUnlinkMedia(tmpDir, 'item-abc.png');
      assert.equal(delRes.deleted, true);
      assert.equal(fs.existsSync(validFile), false);

      const missRes = safeUnlinkMedia(tmpDir, 'nonexistent.png');
      assert.equal(missRes.missing, true);
      assert.equal(missRes.failed, false);

      const travRes = safeUnlinkMedia(tmpDir, '../outside.png');
      assert.equal(travRes.failed, true);
      assert.equal(travRes.reason, 'invalid_path');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('escapes regex characters and creates non-reversible audit digests', () => {
    assert.equal(escapeRegex('a.b*(c)?'), 'a\\.b\\*\\(c\\)\\?');
    const d1 = createAuditDigest('507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012');
    assert.match(d1, /^[0-9A-F]{12}$/);
    assert.equal(d1, createAuditDigest('507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012'));
  });
});

