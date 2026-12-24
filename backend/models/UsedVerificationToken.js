const mongoose = require('mongoose');

/**
 * UsedVerificationToken Schema
 * Tracks consumed emailVerificationToken JTIs so a single OTP verification
 * cannot be replayed for duplicate submissions. Auto-expires via TTL index.
 */
const usedVerificationTokenSchema = new mongoose.Schema({
  jti: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  purpose: {
    type: String,
    enum: ['lost', 'found'],
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 },
  },
});

module.exports = mongoose.model('UsedVerificationToken', usedVerificationTokenSchema);

