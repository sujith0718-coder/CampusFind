const mongoose = require('mongoose');

/**
 * Anonymized AuditLog Schema
 * Stores strictly non-PII operational metadata for accountability and aggregate metrics.
 */
const auditLogSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
  adminId: {
    type: String,
    required: false,
  },
  eventType: {
    type: String,
    enum: ['resolved', 'rejected_purged'],
    default: 'resolved',
  },
  resolvedCategory: {
    type: String,
    required: false,
  },
  timeToResolveDays: {
    type: Number,
    required: false,
  },
  caseRefDigest: {
    type: String,
    required: false,
  },
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

module.exports = AuditLog;
