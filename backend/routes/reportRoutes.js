const express = require('express');
const fs = require('fs');
const { upload } = require('../middleware/upload');
const { createRateLimiter } = require('../middleware/rateLimit');
const LostReport = require('../models/LostReport');
const FoundQuery = require('../models/FoundQuery');
const { ITEM_CATEGORIES, FIELD_LIMITS } = require('../utils/constants');
const {
  generateReferenceNumber,
  detectImageTypeFromMagicBytes,
} = require('../utils/security');

const router = express.Router();

// Rate limiter for public report submissions (30 requests per 15 minutes per IP)
const reportLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many submissions from this network. Please wait a few minutes and try again.',
});

/**
 * Safely deletes a temporary uploaded file from disk.
 */
function safeUnlink(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      console.error('Failed to delete temporary file:', err.message);
    }
  }
}

/**
 * Validates email format and max length.
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return (
    typeof email === 'string' &&
    email.trim().length <= FIELD_LIMITS.email &&
    emailRegex.test(email.trim())
  );
}

/**
 * Validates phone number format (digits, spaces, +, -, parentheses; 7-20 chars and >= 7 digits).
 */
function isValidPhone(phone) {
  if (typeof phone !== 'string') return false;
  const trimmed = phone.trim();
  const phoneRegex = /^[0-9+\-\s()]{7,20}$/;
  const digitCount = (trimmed.match(/\d/g) || []).length;
  return phoneRegex.test(trimmed) && digitCount >= 7 && digitCount <= 15;
}

/**
 * Validates text field presence and maximum length.
 */
function validateTextField(value, label, maxLength, errors) {
  if (typeof value !== 'string' || !value.trim()) {
    errors.push(`${label} is required`);
    return '';
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    errors.push(`${label} must be ${maxLength} characters or fewer`);
    return '';
  }
  return trimmed;
}

/**
 * Multer error handling wrapper for routes.
 */
function handleMulterUpload(uploadMiddleware) {
  return (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            status: 'fail',
            message: 'Uploaded file exceeds the 5 MB maximum limit.',
          });
        }
        if (err.code === 'INVALID_FILE_TYPE') {
          return res.status(400).json({
            status: 'fail',
            message: err.message,
          });
        }
        return res.status(400).json({
          status: 'fail',
          message: 'File upload failed. Please attach valid PNG, JPEG, or WebP images under 5 MB.',
        });
      }
      return next();
    });
  };
}

/**
 * Saves a Mongoose document with retry on unlikely referenceNumber collision.
 */
async function saveWithUniqueReference(createDocFn, kind) {
  const maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const referenceNumber = generateReferenceNumber(kind);
    const doc = createDocFn(referenceNumber);
    try {
      await doc.save();
      return doc;
    } catch (err) {
      const isDuplicateRef = err?.code === 11000 && err?.keyPattern?.referenceNumber;
      if (!isDuplicateRef || attempt === maxAttempts - 1) {
        throw err;
      }
    }
  }
  throw new Error('Could not generate unique reference number');
}

/**
 * POST /api/reports/lost
 * Request: multipart/form-data
 * Preserves existing field contract and adds `referenceNumber` in response.
 */
router.post(
  '/lost',
  reportLimiter,
  handleMulterUpload(upload.single('itemImage')),
  async (req, res) => {
    const uploadedFilePath = req.file ? req.file.path : null;

    try {
      // Verify magic bytes for uploaded image before persisting
      if (req.file) {
        const detectedType = detectImageTypeFromMagicBytes(uploadedFilePath);
        if (!detectedType) {
          safeUnlink(uploadedFilePath);
          return res.status(400).json({
            status: 'fail',
            message: 'Uploaded file is not a valid PNG, JPEG, or WebP image.',
          });
        }
      }

      const body = req.body || {};
      const errors = [];

      const studentName = validateTextField(body.studentName, 'Student name', FIELD_LIMITS.name, errors);
      const studentRollNumber = validateTextField(body.studentRollNumber, 'Student roll number', FIELD_LIMITS.rollNumber, errors);

      let studentEmail = '';
      if (!body.studentEmail || typeof body.studentEmail !== 'string' || !body.studentEmail.trim()) {
        errors.push('Student email is required');
      } else if (!isValidEmail(body.studentEmail)) {
        errors.push('A valid email address is required');
      } else {
        studentEmail = body.studentEmail.trim().toLowerCase();
      }

      let studentPhone = '';
      if (!body.studentPhone || typeof body.studentPhone !== 'string' || !body.studentPhone.trim()) {
        errors.push('Student phone number is required');
      } else if (!isValidPhone(body.studentPhone)) {
        errors.push('A valid phone number is required (7 to 15 digits)');
      } else {
        studentPhone = body.studentPhone.trim();
      }

      const itemName = validateTextField(body.itemName, 'Item name', FIELD_LIMITS.itemName, errors);

      let itemCategory = '';
      if (!body.itemCategory || typeof body.itemCategory !== 'string' || !body.itemCategory.trim()) {
        errors.push('Item category is required');
      } else if (!ITEM_CATEGORIES.includes(body.itemCategory.trim())) {
        errors.push('Please select a valid item category');
      } else {
        itemCategory = body.itemCategory.trim();
      }

      const itemCharacteristics = validateTextField(
        body.itemCharacteristics,
        'Item characteristics',
        FIELD_LIMITS.characteristics,
        errors
      );

      let parsedLostTime = null;
      if (!body.approxLostTime || typeof body.approxLostTime !== 'string' || !body.approxLostTime.trim()) {
        errors.push('Approximate lost date & time is required');
      } else {
        const parsedDate = new Date(body.approxLostTime);
        if (Number.isNaN(parsedDate.getTime())) {
          errors.push('Approximate lost date & time must be a valid date');
        } else if (parsedDate.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
          errors.push('Approximate lost date & time cannot be in the future');
        } else {
          parsedLostTime = parsedDate;
        }
      }

      const approxLostLocation = validateTextField(
        body.approxLostLocation,
        'Approximate lost location',
        FIELD_LIMITS.location,
        errors
      );

      if (errors.length > 0) {
        safeUnlink(uploadedFilePath);
        return res.status(400).json({
          status: 'fail',
          message: errors[0],
          errors,
        });
      }

      const newReport = await saveWithUniqueReference(
        (referenceNumber) =>
          new LostReport({
            referenceNumber,
            studentName,
            studentRollNumber,
            studentEmail,
            studentPhone,
            itemName,
            itemCategory,
            itemCharacteristics,
            approxLostTime: parsedLostTime,
            approxLostLocation,
            itemImage: req.file ? req.file.filename : null,
            status: 'active',
          }),
        'lost'
      );

      return res.status(201).json({
        status: 'success',
        message: 'Your report has been successfully received.',
        reportId: newReport._id,
        referenceNumber: newReport.referenceNumber,
      });
    } catch (err) {
      safeUnlink(uploadedFilePath);
      console.error('Error in POST /api/reports/lost:', err.message);
      return res.status(500).json({
        status: 'error',
        message: 'An error occurred while processing your report. Please try again later.',
      });
    }
  }
);

/**
 * POST /api/reports/found
 * Request: multipart/form-data
 * Preserves existing field contract and adds `referenceNumber` in response.
 */
router.post(
  '/found',
  reportLimiter,
  handleMulterUpload(
    upload.fields([
      { name: 'itemImage', maxCount: 1 },
      { name: 'locationImage', maxCount: 1 },
    ])
  ),
  async (req, res) => {
    const itemFile = req.files && req.files.itemImage ? req.files.itemImage[0] : null;
    const locationFile = req.files && req.files.locationImage ? req.files.locationImage[0] : null;

    const cleanupFiles = () => {
      if (itemFile) safeUnlink(itemFile.path);
      if (locationFile) safeUnlink(locationFile.path);
    };

    try {
      // Verify real image signatures via magic bytes
      if (itemFile && !detectImageTypeFromMagicBytes(itemFile.path)) {
        cleanupFiles();
        return res.status(400).json({
          status: 'fail',
          message: 'Found item image is not a valid PNG, JPEG, or WebP image.',
        });
      }
      if (locationFile && !detectImageTypeFromMagicBytes(locationFile.path)) {
        cleanupFiles();
        return res.status(400).json({
          status: 'fail',
          message: 'Location image is not a valid PNG, JPEG, or WebP image.',
        });
      }

      const body = req.body || {};
      const errors = [];

      const name = validateTextField(body.name, 'Full name', FIELD_LIMITS.name, errors);
      const rollNumber = validateTextField(body.rollNumber, 'Roll number', FIELD_LIMITS.rollNumber, errors);

      let email = '';
      if (!body.email || typeof body.email !== 'string' || !body.email.trim()) {
        errors.push('Email address is required');
      } else if (!isValidEmail(body.email)) {
        errors.push('A valid email address is required');
      } else {
        email = body.email.trim().toLowerCase();
      }

      let phone = '';
      if (!body.phone || typeof body.phone !== 'string' || !body.phone.trim()) {
        errors.push('Phone number is required');
      } else if (!isValidPhone(body.phone)) {
        errors.push('A valid phone number is required (7 to 15 digits)');
      } else {
        phone = body.phone.trim();
      }

      const itemName = validateTextField(body.itemName, 'Item name', FIELD_LIMITS.itemName, errors);

      let category = '';
      if (!body.category || typeof body.category !== 'string' || !body.category.trim()) {
        errors.push('Category is required');
      } else if (!ITEM_CATEGORIES.includes(body.category.trim())) {
        errors.push('Please select a valid item category');
      } else {
        category = body.category.trim();
      }

      const characteristics = validateTextField(
        body.characteristics,
        'Item characteristics',
        FIELD_LIMITS.characteristics,
        errors
      );

      const location = validateTextField(body.location, 'Found location', FIELD_LIMITS.location, errors);

      if (!itemFile) {
        errors.push('Found item image is required');
      }

      if (errors.length > 0) {
        cleanupFiles();
        return res.status(400).json({
          status: 'fail',
          message: errors[0],
          errors,
        });
      }

      const newQuery = await saveWithUniqueReference(
        (referenceNumber) =>
          new FoundQuery({
            referenceNumber,
            name,
            rollNumber,
            email,
            phone,
            itemName,
            category,
            characteristics,
            location,
            itemImage: itemFile.filename,
            locationImage: locationFile ? locationFile.filename : null,
            status: 'pending',
          }),
        'found'
      );

      return res.status(201).json({
        status: 'success',
        message: 'Query submitted. Please hand over the physical item to administration.',
        queryId: newQuery._id,
        referenceNumber: newQuery.referenceNumber,
      });
    } catch (err) {
      cleanupFiles();
      console.error('Error in POST /api/reports/found:', err.message);
      return res.status(500).json({
        status: 'error',
        message: 'An error occurred while processing your query. Please try again later.',
      });
    }
  }
);

module.exports = router;
