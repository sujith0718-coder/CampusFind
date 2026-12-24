const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const EmailOtp = require('../models/EmailOtp');
const { createRateLimiter } = require('../middleware/rateLimit');
const { sendOtpEmail, isEmailProviderConfigured } = require('../utils/emailService');

const router = express.Router();

const OTP_EXPIRY_MINUTES = 10;
const OTP_EXPIRY_MS = OTP_EXPIRY_MINUTES * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const VERIFICATION_TOKEN_TTL = '15m';
const VALID_PURPOSES = ['lost', 'found'];

const requestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'Too many verification code requests. Please wait a few minutes and try again.',
});

const verifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many verification attempts. Please wait a few minutes and try again.',
});

function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return typeof email === 'string' && email.trim().length <= 180 && emailRegex.test(email.trim());
}

function getOtpSecret() {
  return process.env.OTP_SECRET || process.env.JWT_SECRET || '';
}

function hashOtpCode(email, purpose, code) {
  const secret = getOtpSecret();
  return crypto
    .createHmac('sha256', secret)
    .update(`${email}:${purpose}:${code}`)
    .digest('hex');
}

function constantTimeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

/**
 * POST /api/otp/request
 * Body: { email, purpose: 'lost' | 'found' }
 */
router.post('/request', requestLimiter, async (req, res) => {
  const { email, purpose } = req.body || {};

  if (!isValidEmail(email)) {
    return res.status(400).json({
      status: 'fail',
      message: 'Please enter a valid email address.',
    });
  }

  if (!VALID_PURPOSES.includes(purpose)) {
    return res.status(400).json({
      status: 'fail',
      message: 'Invalid verification purpose.',
    });
  }

  const secret = getOtpSecret();
  if (!secret) {
    return res.status(500).json({
      status: 'error',
      message: 'Verification service configuration is unavailable.',
    });
  }

  const provider = isEmailProviderConfigured();
  if (!provider) {
    return res.status(503).json({
      status: 'error',
      message: 'Email OTP service is not configured yet. Please contact the campus administrator.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    // Enforce per-email resend cooldown
    const existing = await EmailOtp.findOne({
      email: normalizedEmail,
      purpose,
      consumed: false,
      expiresAt: { $gt: new Date() },
    }).sort({ lastSentAt: -1 });

    if (existing && existing.lastSentAt) {
      const elapsed = Date.now() - new Date(existing.lastSentAt).getTime();
      if (elapsed < OTP_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          status: 'fail',
          message: `Please wait ${waitSec}s before requesting another code.`,
          retryAfterSeconds: waitSec,
        });
      }
    }

    // Generate cryptographically secure 6-digit OTP
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashOtpCode(normalizedEmail, purpose, code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

    // Replace any prior unconsumed OTP for this email + purpose
    await EmailOtp.deleteMany({ email: normalizedEmail, purpose, consumed: false });

    const otpDoc = await EmailOtp.create({
      email: normalizedEmail,
      purpose,
      codeHash,
      attempts: 0,
      lastSentAt: new Date(),
      consumed: false,
      expiresAt,
    });

    try {
      await sendOtpEmail({
        to: normalizedEmail,
        code,
        purpose,
        expiresMinutes: OTP_EXPIRY_MINUTES,
      });
    } catch (sendErr) {
      // Remove orphaned OTP if email delivery failed
      await EmailOtp.findByIdAndDelete(otpDoc._id).catch(() => {});
      console.error('OTP email delivery failed:', sendErr.message);
      return res.status(503).json({
        status: 'error',
        message: 'Could not send verification email right now. Please try again later.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message:
        provider === 'dev_console'
          ? 'Verification code generated (dev mode: check server console).'
          : 'A 6-digit verification code has been sent to your email.',
      expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
      cooldownSeconds: Math.round(OTP_COOLDOWN_MS / 1000),
    });
  } catch (err) {
    console.error('Error in POST /api/otp/request:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to generate verification code. Please try again.',
    });
  }
});

/**
 * POST /api/otp/verify
 * Body: { email, purpose: 'lost' | 'found', code: '123456' }
 */
router.post('/verify', verifyLimiter, async (req, res) => {
  const { email, purpose, code } = req.body || {};

  if (!isValidEmail(email)) {
    return res.status(400).json({ status: 'fail', message: 'Enter a valid email address.' });
  }
  if (!VALID_PURPOSES.includes(purpose)) {
    return res.status(400).json({ status: 'fail', message: 'Invalid verification purpose.' });
  }
  if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
    return res.status(400).json({ status: 'fail', message: 'Enter the 6-digit verification code.' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret || !getOtpSecret()) {
    return res.status(500).json({
      status: 'error',
      message: 'Verification service configuration is unavailable.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();

  try {
    const otpRecord = await EmailOtp.findOne({
      email: normalizedEmail,
      purpose,
      consumed: false,
      expiresAt: { $gt: new Date() },
    }).sort({ lastSentAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({
        status: 'fail',
        message: 'Verification code is invalid or expired. Please request a new code.',
      });
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await EmailOtp.findByIdAndDelete(otpRecord._id).catch(() => {});
      return res.status(429).json({
        status: 'fail',
        message: 'Too many incorrect attempts. Please request a new verification code.',
      });
    }

    const expectedHash = hashOtpCode(normalizedEmail, purpose, normalizedCode);
    const isMatch = constantTimeHexEqual(expectedHash, otpRecord.codeHash);

    if (!isMatch) {
      const updated = await EmailOtp.findByIdAndUpdate(
        otpRecord._id,
        { $inc: { attempts: 1 } },
        { new: true }
      );
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - (updated?.attempts || 0));
      if (remaining === 0) {
        await EmailOtp.findByIdAndDelete(otpRecord._id).catch(() => {});
        return res.status(429).json({
          status: 'fail',
          message: 'Too many incorrect attempts. Please request a new verification code.',
        });
      }
      return res.status(400).json({
        status: 'fail',
        message: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
    }

    // Mark OTP consumed atomically to prevent double verification
    const consumedDoc = await EmailOtp.findOneAndUpdate(
      { _id: otpRecord._id, consumed: false },
      { $set: { consumed: true } },
      { new: true }
    );

    if (!consumedDoc) {
      return res.status(409).json({
        status: 'fail',
        message: 'This verification code has already been used.',
      });
    }

    const jti = crypto.randomUUID();
    const verificationToken = jwt.sign(
      {
        type: 'email_otp_verified',
        email: normalizedEmail,
        purpose,
        jti,
      },
      secret,
      { algorithm: 'HS256', expiresIn: VERIFICATION_TOKEN_TTL }
    );

    return res.status(200).json({
      status: 'success',
      verified: true,
      email: normalizedEmail,
      purpose,
      verificationToken,
      expiresInSeconds: 15 * 60,
    });
  } catch (err) {
    console.error('Error in POST /api/otp/verify:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Verification failed. Please try again.',
    });
  }
});

module.exports = router;

