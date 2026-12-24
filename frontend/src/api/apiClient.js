import axios from 'axios';

const rawBaseURL = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '';
const baseURL = rawBaseURL.trim().replace(/\/+$/, '').replace(/\/api$/i, '');

export const apiClient = axios.create({
  baseURL,
  timeout: 25000,
  headers: {
    Accept: 'application/json',
  },
});

/**
 * Extracts a clean, user-safe error message from an Axios error.
 */
export function extractErrorMessage(err, fallback = 'An unexpected error occurred. Please try again.') {
  if (err?.code === 'ECONNABORTED') {
    return 'The request timed out. Please check your connection and try again.';
  }
  if (err?.response?.status === 429) {
    return err.response.data?.message || 'Too many requests. Please wait a moment and try again.';
  }
  if (err?.response?.data?.message) {
    return err.response.data.message;
  }
  if (!err?.response) {
    return 'Unable to reach the server. Please verify your internet connection and try again.';
  }
  return fallback;
}

/**
 * Request a 6-digit Email OTP verification code
 * POST /api/otp/request
 */
export async function requestEmailOtp({ email, purpose }) {
  const response = await apiClient.post('/api/otp/request', {
    email: email.trim(),
    purpose,
  });
  return response.data;
}

/**
 * Verify a 6-digit Email OTP code
 * POST /api/otp/verify
 */
export async function verifyEmailOtp({ email, purpose, code }) {
  const response = await apiClient.post('/api/otp/verify', {
    email: email.trim(),
    purpose,
    code: code.trim(),
  });
  return response.data;
}

/**
 * Submit Lost Item Report
 * POST /api/reports/lost
 */
export async function submitLostReport(payload, { onUploadProgress } = {}) {
  const formData = new FormData();

  formData.append('studentName', payload.studentName.trim());
  formData.append('studentRollNumber', payload.studentRollNumber.trim());
  formData.append('studentEmail', payload.studentEmail.trim());
  formData.append('studentPhone', payload.studentPhone.trim());
  formData.append('itemName', payload.itemName.trim());
  formData.append('itemCategory', payload.itemCategory);
  formData.append('itemCharacteristics', payload.itemCharacteristics.trim());
  formData.append('emailVerificationToken', payload.emailVerificationToken || '');

  if (payload.approxLostTime) {
    const parsed = new Date(payload.approxLostTime);
    formData.append('approxLostTime', Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString());
  } else {
    formData.append('approxLostTime', '');
  }

  formData.append('approxLostLocation', payload.approxLostLocation.trim());

  if (payload.itemImage instanceof File) {
    formData.append('itemImage', payload.itemImage);
  }

  const response = await apiClient.post('/api/reports/lost', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onUploadProgress
      ? (evt) => {
          if (evt.total) {
            onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        }
      : undefined,
  });

  return response.data;
}

/**
 * Submit Found Item Query
 * POST /api/reports/found
 */
export async function submitFoundQuery(payload, { onUploadProgress } = {}) {
  const formData = new FormData();

  formData.append('name', payload.name.trim());
  formData.append('rollNumber', payload.rollNumber.trim());
  formData.append('email', payload.email.trim());
  formData.append('phone', payload.phone.trim());
  formData.append('itemName', payload.itemName.trim());
  formData.append('category', payload.category);
  formData.append('characteristics', payload.characteristics.trim());
  formData.append('location', payload.location.trim());
  formData.append('emailVerificationToken', payload.emailVerificationToken || '');

  if (payload.itemImage instanceof File) {
    formData.append('itemImage', payload.itemImage);
  }

  if (payload.locationImage instanceof File) {
    formData.append('locationImage', payload.locationImage);
  }

  const response = await apiClient.post('/api/reports/found', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onUploadProgress
      ? (evt) => {
          if (evt.total) {
            onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        }
      : undefined,
  });

  return response.data;
}
