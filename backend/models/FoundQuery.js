const mongoose = require('mongoose');
const { FOUND_QUERY_STATUSES, FIELD_LIMITS } = require('../utils/constants');

/**
 * FoundQuery Schema
 * Preserves existing field names and adds case management metadata.
 */
const foundQuerySchema = new mongoose.Schema(
  {
    referenceNumber: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Finder name is required'],
      trim: true,
      maxlength: FIELD_LIMITS.name,
    },
    rollNumber: {
      type: String,
      required: [true, 'Finder roll number is required'],
      trim: true,
      maxlength: FIELD_LIMITS.rollNumber,
    },
    email: {
      type: String,
      required: [true, 'Finder email is required'],
      trim: true,
      lowercase: true,
      maxlength: FIELD_LIMITS.email,
    },
    phone: {
      type: String,
      required: [true, 'Finder phone number is required'],
      trim: true,
      maxlength: FIELD_LIMITS.phone,
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: FIELD_LIMITS.itemName,
    },
    category: {
      type: String,
      required: [true, 'Item category is required'],
      trim: true,
    },
    characteristics: {
      type: String,
      required: [true, 'Item characteristics are required'],
      trim: true,
      maxlength: FIELD_LIMITS.characteristics,
    },
    location: {
      type: String,
      required: [true, 'Found location is required'],
      trim: true,
      maxlength: FIELD_LIMITS.location,
    },
    itemImage: {
      type: String,
      required: [true, 'Found item image is required'],
    },
    locationImage: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: FOUND_QUERY_STATUSES,
      default: 'pending',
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

foundQuerySchema.index({ status: 1, createdAt: -1 });
foundQuerySchema.index({ category: 1, createdAt: -1 });

const FoundQuery = mongoose.model('FoundQuery', foundQuerySchema);

module.exports = FoundQuery;
