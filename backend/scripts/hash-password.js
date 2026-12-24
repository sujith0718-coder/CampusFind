#!/usr/bin/env node
/**
 * Utility script to generate a scrypt password hash for ADMIN_PASSWORD_HASH.
 * Usage: node scripts/hash-password.js "YourStrongPasswordHere"
 */
const { hashPassword } = require('../utils/security');

const input = process.argv[2];
if (!input || input.length < 8) {
  console.error('Usage: node scripts/hash-password.js "<password (min 8 chars)>"');
  process.exit(1);
}

console.log(hashPassword(input));

