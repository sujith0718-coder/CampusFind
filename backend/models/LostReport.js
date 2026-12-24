const mongoose = require('mongoose');
const { LOST_REPORT_STATUSES, FIELD_LIMITS } = require('../utils/constants');

/**
 * LostReport Schema
 * Preserves existing field names and adds case management metadata.
 */
const lostReportSchema = new mongoose.Schema(
  {
    referenceNumber: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
      index: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      maxlength: FIELD_LIMITS.name,
    },
    studentRollNumber: {
      type: String,
      required: [true, 'Student roll number is required'],
      trim: true,
      maxlength: FIELD_LIMITS.rollNumber,
    },
    studentEmail: {
      type: String,
      required: [true, 'Student email is required'],
      trim: true,
      lowercase: true,
      maxlength: FIELD_LIMITS.email,
    },
    studentPhone: {
      type: String,
      required: [true, 'Student phone number is required'],
      trim: true,
      maxlength: FIELD_LIMITS.phone,
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: FIELD_LIMITS.itemName,
    },
    itemCategory: {
      type: String,
      required: [true, 'Item category is required'],
      trim: true,
    },
    itemCharacteristics: {
      type: String,
      required: [true, 'Item characteristics are required'],
      trim: true,
      maxlength: FIELD_LIMITS.characteristics,
    },
    approxLostTime: {
      type: Date,
      required: [true, 'Approximate lost time is required'],
    },
    approxLostLocation: {
      type: String,
      required: [true, 'Approximate lost location is required'],
      trim: true,
      maxlength: FIELD_LIMITS.location,
    },
    itemImage: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: LOST_REPORT_STATUSES,
      default: 'active',
    },
    internalNotes: {
      type: String,
      default: '',
      maxlength: FIELD_LIMITS.internalNotes,
    },
    updatedBy: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

lostReportSchema.index({ status: 1, createdAt: -1 });
lostReportSchema.index({ itemCategory: 1, createdAt: -1 });

const LostReport = mongoose.model('LostReport', lostReportSchema);

module.exports = LostReport;
