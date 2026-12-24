export const ITEM_CATEGORIES = [
  'Electronics',
  'Documents/ID Cards',
  'Keys',
  'Bags & Wallets',
  'Clothing & Apparel',
  'Books & Stationery',
  'Accessories & Jewellery',
  'Other',
];

export const QUICK_LOCATIONS = [
  'Library',
  'Canteen',
  'Main Block',
  'Lab Complex',
  'Auditorium',
  'Hostel',
  'Parking',
  'Sports Ground',
];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
export const ALLOWED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

export const CASE_STATUS_META = {
  active: { label: 'Submitted', tone: 'submitted', description: 'Logged in queue, awaiting review' },
  pending: { label: 'Submitted', tone: 'submitted', description: 'Logged in queue, awaiting handover/review' },
  under_review: { label: 'Under Review', tone: 'review', description: 'Staff is reviewing details' },
  potential_match: { label: 'Potential Match', tone: 'match', description: 'Candidate match identified' },
  awaiting_verification: { label: 'Awaiting Verification', tone: 'verify', description: 'Ownership verification pending' },
  ready_for_handover: { label: 'Ready for Handover', tone: 'handover', description: 'Verified and ready for pickup' },
  resolved: { label: 'Resolved', tone: 'handover', description: 'Matched and purged' },
  rejected: { label: 'Rejected', tone: 'rejected', description: 'Closed as invalid or non-matching' },
};

export const WORKFLOW_STATUS_OPTIONS = [
  { value: 'under_review', label: 'Under Review' },
  { value: 'potential_match', label: 'Potential Match' },
  { value: 'awaiting_verification', label: 'Awaiting Verification' },
  { value: 'ready_for_handover', label: 'Ready for Handover' },
  { value: 'rejected', label: 'Rejected' },
];

export function getStatusMeta(status) {
  return CASE_STATUS_META[status] || { label: status || 'Unknown', tone: 'submitted', description: '' };
}

export function getDefaultStatusForKind(kind) {
  return kind === 'found' ? 'pending' : 'active';
}

export function getStatusSelectOptions(kind) {
  const initialValue = getDefaultStatusForKind(kind);
  return [{ value: initialValue, label: 'Submitted' }, ...WORKFLOW_STATUS_OPTIONS];
}

export function validateEmail(email) {
  if (!email || !email.trim()) return 'Email address is required.';
  if (email.trim().length > 180) return 'Email address must be 180 characters or fewer.';
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!regex.test(email.trim())) return 'Enter a valid email address, such as student@campus.edu.';
  return '';
}

export function validatePhone(phone) {
  if (!phone || !phone.trim()) return 'Phone number is required.';
  const trimmed = phone.trim();
  const phoneRegex = /^[0-9+\-\s()]{7,20}$/;
  const digitCount = (trimmed.match(/\d/g) || []).length;
  if (!phoneRegex.test(trimmed) || digitCount < 7 || digitCount > 15) {
    return 'Enter a valid phone number (7 to 15 digits).';
  }
  return '';
}

export function validateImageFile(file, { required = false } = {}) {
  if (!file) {
    return required ? 'Please attach a clear photo of the found item.' : '';
  }
  const lowerName = (file.name || '').toLowerCase();
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = ALLOWED_IMAGE_TYPES.includes(file.type);

  if (!hasAllowedMime || !hasAllowedExt) {
    return 'Unsupported file format. Please upload a PNG, JPEG, or WebP image.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image exceeds the 5 MB size limit. Please choose a smaller photo.';
  }
  return '';
}

export function formatShortDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getDisplayReference(record, kind) {
  if (record?.referenceNumber) return record.referenceNumber;
  if (record?._id) {
    const prefix = kind === 'found' ? 'CF-F' : 'CF-L';
    return `${prefix}-${String(record._id).slice(-6).toUpperCase()}`;
  }
  return 'UNASSIGNED';
}

export function usePageTitle(title) {
  // Simple helper imported safely by pages
  if (typeof document !== 'undefined' && title) {
    document.title = title;
  }
}

