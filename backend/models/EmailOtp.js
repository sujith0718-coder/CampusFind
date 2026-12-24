const mongoose = require('mongoose');

/**
 * EmailOtp Schema
 * Stores only HMAC-SHA256 hashed 6-digit codes with automatic MongoDB TTL expiration.
 */
const emailOtpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  purpose: {
    type: String,
    enum: ['lost', 'found'],
    required: true,
  },
  codeHash: {
    type: String,
    required: true,
  },
  attempts: {
    type: Number,
    default: 0,
  },
  lastSentAt: {
    type: Date,
    default: Date.now,
  },
  consumed: {
    type: Boolean,
    default: false,
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 }, // TTL index: MongoDB auto-removes expired documents
  },
});

emailOtpSchema.index({ email: 1, purpose: 1, consumed: 1 });

module.exports = mongoose.model('EmailOtp', emailOtpSchema);

