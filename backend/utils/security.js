const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * Generates a collision-resistant, non-sequential case reference number.
 * Format: CF-L-26A1B2C3 or CF-F-26A1B2C3
 */
function generateReferenceNumber(kind) {
  const prefix = kind === 'found' ? 'CF-F' : 'CF-L';
  const year = String(new Date().getFullYear()).slice(-2);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}${rand}`;
}

/**
 * Constant-time string comparison using SHA-256 digests so length does not leak timing.
 */
function safeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Creates a scrypt password hash formatted as: scrypt:<saltHex>:<derivedKeyHex>
 */
function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

/**
 * Verifies an admin password against a scrypt hash (preferred) or plain env password (compatibility).
 * Fails closed if neither is configured.
 */
function verifyAdminPassword(inputPassword, { passwordHash, plainPassword }) {
  if (typeof inputPassword !== 'string' || inputPassword.length === 0) {
    return { configured: Boolean(passwordHash || plainPassword), valid: false };
  }

  if (passwordHash && typeof passwordHash === 'string' && passwordHash.startsWith('scrypt:')) {
    const parts = passwordHash.split(':');
    if (parts.length !== 3) {
      return { configured: false, valid: false };
    }
    const [, salt, storedHex] = parts;
    try {
      const derived = crypto.scryptSync(inputPassword, salt, 64);
      const storedBuf = Buffer.from(storedHex, 'hex');
      if (derived.length !== storedBuf.length) {
        return { configured: true, valid: false };
      }
      return { configured: true, valid: crypto.timingSafeEqual(derived, storedBuf) };
    } catch {
      return { configured: false, valid: false };
    }
  }

  if (plainPassword && typeof plainPassword === 'string' && plainPassword.length > 0) {
    return { configured: true, valid: safeStringEqual(inputPassword, plainPassword) };
  }

  return { configured: false, valid: false };
}

/**
 * Validates that a filename contains no traversal sequences or separators.
 */
function isSafeFilename(filename) {
  if (typeof filename !== 'string' || !filename.trim()) return false;
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\') || filename.includes('\0')) {
    return false;
  }
  return /^[a-zA-Z0-9._-]+$/.test(filename);
}

/**
 * Resolves a filename strictly inside uploadDir to prevent path traversal attacks.
 * Returns null if invalid or outside uploadDir.
 */
function resolveSafeUploadPath(uploadDir, filename) {
  if (!isSafeFilename(filename)) return null;
  const resolvedBase = path.resolve(uploadDir);
  const resolvedTarget = path.resolve(resolvedBase, path.basename(filename));
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return null;
  return resolvedTarget;
}

/**
 * Validates file signature (magic bytes) for PNG, JPEG, and WebP images.
 * Prevents spoofed MIME types or renamed executable/HTML/SVG files.
 */
function detectImageTypeFromMagicBytes(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buffer, 0, 12, 0);
    if (bytesRead < 12) return null;

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return 'image/png';
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'image/jpeg';
    }

    // WebP: RIFF....WEBP
    if (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'image/webp';
    }

    return null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close error
      }
    }
  }
}

/**
 * Returns MIME type by file extension for serving validated image uploads.
 */
function mimeTypeFromFilename(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'application/octet-stream';
}

/**
 * Escapes special RegExp characters for safe MongoDB regex queries.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Creates a non-reversible short digest for anonymized audit correlation (zero PII).
 */
function createAuditDigest(lostId, foundId) {
  return crypto
    .createHash('sha256')
    .update(`${lostId}:${foundId}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
}

/**
 * Checks whether the active Mongoose connection supports multi-document transactions.
 * Note: MongoDB Atlas reports topology type 'ReplicaSetWithPrimary' (NOT 'ReplicaSet').
 */
function supportsTransactions(mongooseInstance) {
  const topologyType = mongooseInstance?.connection?.client?.topology?.description?.type;
  return ['ReplicaSetWithPrimary', 'Sharded', 'ReplicaSet'].includes(topologyType);
}

/**
 * Safely deletes an uploaded media file strictly within uploadDir.
 * Returns status object: { deleted, missing, failed, filename }
 */
function safeUnlinkMedia(uploadDir, filename) {
  if (!filename) {
    return { deleted: false, missing: true, failed: false, filename: null };
  }
  const targetPath = resolveSafeUploadPath(uploadDir, filename);
  if (!targetPath) {
    return { deleted: false, missing: false, failed: true, filename, reason: 'invalid_path' };
  }
  try {
    if (!fs.existsSync(targetPath)) {
      return { deleted: false, missing: true, failed: false, filename };
    }
    fs.unlinkSync(targetPath);
    return { deleted: true, missing: false, failed: false, filename };
  } catch (err) {
    console.error('Failed to delete media file:', err.message);
    return { deleted: false, missing: false, failed: true, filename, reason: 'unlink_error' };
  }
}

module.exports = {
  generateReferenceNumber,
  safeStringEqual,
  hashPassword,
  verifyAdminPassword,
  isSafeFilename,
  resolveSafeUploadPath,
  detectImageTypeFromMagicBytes,
  mimeTypeFromFilename,
  escapeRegex,
  createAuditDigest,
  supportsTransactions,
  safeUnlinkMedia,
};

