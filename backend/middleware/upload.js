const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { MAX_UPLOAD_BYTES } = require('../utils/constants');

// Support configurable persistent disk mount path (e.g. Render Persistent Disk) or local fallback
const uploadDir = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MIME_TO_EXT = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
};

// Disk storage configuration using cryptographically random filenames
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] || '.bin';
    const randomId = crypto.randomBytes(10).toString('hex');
    const safeField = file.fieldname === 'locationImage' ? 'location' : 'item';
    cb(null, `${safeField}-${Date.now()}-${randomId}${ext}`);
  },
});

// Strict file filter: allow only PNG, JPEG, and WebP extensions & MIME types
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = ['.png', '.jpg', '.jpeg', '.webp'];

  if (allowedMimeTypes.includes(file.mimetype) && allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    const error = new Error('Invalid file type. Only PNG, JPEG, and WebP images are permitted.');
    error.code = 'INVALID_FILE_TYPE';
    cb(error, false);
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 2,
    fields: 20,
    fieldSize: 64 * 1024,
  },
  fileFilter,
});

module.exports = {
  upload,
  uploadDir,
};
