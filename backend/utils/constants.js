/**
 * Shared CampusFind domain constants.
 * Preserves backward compatibility with existing records ('active' / 'pending').
 */

const ITEM_CATEGORIES = [
  'Electronics',
  'Documents/ID Cards',
  'Keys',
  'Bags & Wallets',
  'Clothing & Apparel',
  'Books & Stationery',
  'Accessories & Jewellery',
  'Other',
];

const LOST_REPORT_STATUSES = [
  'active', // Legacy default — displayed as "Submitted"
  'under_review',
  'potential_match',
  'awaiting_verification',
  'ready_for_handover',
  'resolved',
  'rejected',
];

const FOUND_QUERY_STATUSES = [
  'pending', // Legacy default — displayed as "Submitted"
  'under_review',
  'potential_match',
  'awaiting_verification',
  'ready_for_handover',
  'resolved',
  'rejected',
];

const OPEN_LOST_STATUSES = [
  'active',
  'under_review',
  'potential_match',
  'awaiting_verification',
  'ready_for_handover',
];

const OPEN_FOUND_STATUSES = [
  'pending',
  'under_review',
  'potential_match',
  'awaiting_verification',
  'ready_for_handover',
];

// Statuses allowed via PATCH (cannot directly mark 'resolved' — must use POST /api/admin/resolve)
const PATCHABLE_LOST_STATUSES = OPEN_LOST_STATUSES.concat(['rejected']);
const PATCHABLE_FOUND_STATUSES = OPEN_FOUND_STATUSES.concat(['rejected']);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const FIELD_LIMITS = {
  name: 120,
  rollNumber: 40,
  email: 180,
  phone: 25,
  itemName: 140,
  characteristics: 1500,
  location: 240,
  internalNotes: 2000,
};

module.exports = {
  ITEM_CATEGORIES,
  LOST_REPORT_STATUSES,
  FOUND_QUERY_STATUSES,
  OPEN_LOST_STATUSES,
  OPEN_FOUND_STATUSES,
  PATCHABLE_LOST_STATUSES,
  PATCHABLE_FOUND_STATUSES,
  MAX_UPLOAD_BYTES,
  FIELD_LIMITS,
};

