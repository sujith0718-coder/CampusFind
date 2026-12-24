import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FormField } from '../components/FormField';
import { FileUpload } from '../components/FileUpload';
import { Button } from '../components/Button';
import { ErrorMessage } from '../components/ErrorMessage';
import { WhatHappensNext } from '../components/WhatHappensNext';
import { FormSectionIndicator } from '../components/FormSectionIndicator';
import { EmailOtpVerification } from '../components/EmailOtpVerification';
import { submitLostReport, extractErrorMessage } from '../api/apiClient';
import {
  ITEM_CATEGORIES,
  QUICK_LOCATIONS,
  validateEmail,
  validatePhone,
  validateImageFile,
} from '../utils/constants';
import { sound } from '../utils/sounds';
import {
  User,
  Package,
  Calendar,
  Camera,
  Send,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

const FORM_STEPS = ['You', 'Item', 'When & Where', 'Photo'];

function getMaxLocalDateTime() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export function LostReportPage() {
  const navigate = useNavigate();
  const errorSummaryRef = useRef(null);
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    studentName: '',
    studentRollNumber: '',
    studentEmail: '',
    studentPhone: '',
    itemName: '',
    itemCategory: '',
    itemCharacteristics: '',
    approxLostTime: '',
    approxLostLocation: '',
  });

  const [itemImage, setItemImage] = useState(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [acceptedRules, setAcceptedRules] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);

  const errorKeys = Object.keys(errors).filter((k) => Boolean(errors[k]));
  const isEmailVerified = Boolean(
    emailVerificationToken &&
      verifiedEmail &&
      formData.studentEmail.trim().toLowerCase() === verifiedEmail
  );

  // Live completion tracking for interactive progress bar & section checkmarks
  const completedSections = useMemo(
    () => [
      Boolean(
        formData.studentName.trim() &&
          formData.studentRollNumber.trim() &&
          formData.studentEmail.trim() &&
          formData.studentPhone.trim() &&
          isEmailVerified
      ),
      Boolean(
        formData.itemName.trim() &&
          formData.itemCategory &&
          formData.itemCharacteristics.trim()
      ),
      Boolean(formData.approxLostTime && formData.approxLostLocation.trim()),
      Boolean(itemImage),
    ],
    [formData, itemImage, isEmailVerified]
  );

  const completionPct = useMemo(() => {
    const requiredValues = [
      formData.studentName.trim(),
      formData.studentRollNumber.trim(),
      formData.studentEmail.trim(),
      formData.studentPhone.trim(),
      isEmailVerified,
      formData.itemName.trim(),
      formData.itemCategory,
      formData.itemCharacteristics.trim(),
      formData.approxLostTime,
      formData.approxLostLocation.trim(),
      acceptedRules,
    ];
    const done = requiredValues.filter(Boolean).length;
    return Math.round((done / requiredValues.length) * 100);
  }, [formData, isEmailVerified, acceptedRules]);

  const completedCount = completedSections.filter(Boolean).length;
  const prevDoneRef = useRef(0);
  useEffect(() => {
    if (completedCount > prevDoneRef.current) {
      sound.check();
    }
    prevDoneRef.current = completedCount;
  }, [completedCount]);

  useEffect(() => {
    document.title =
      errorKeys.length > 0
        ? 'Error: Report a Lost Item — CampusFind'
        : 'Report a Lost Item — CampusFind';
  }, [errorKeys.length]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.studentName.trim()) newErrors.studentName = 'Enter your full name.';
    if (!formData.studentRollNumber.trim()) newErrors.studentRollNumber = 'Enter your roll number.';

    const emailErr = validateEmail(formData.studentEmail);
    if (emailErr) newErrors.studentEmail = emailErr;

    const phoneErr = validatePhone(formData.studentPhone);
    if (phoneErr) newErrors.studentPhone = phoneErr;

    if (!formData.itemName.trim()) newErrors.itemName = 'Enter the item name.';
    if (!formData.itemCategory) newErrors.itemCategory = 'Choose a category.';
    if (!formData.itemCharacteristics.trim()) {
      newErrors.itemCharacteristics = 'Add a few identifying details.';
    }

    if (!formData.approxLostTime) {
      newErrors.approxLostTime = 'Enter when you lost it.';
    } else {
      const parsed = new Date(formData.approxLostTime);
      if (Number.isNaN(parsed.getTime())) {
        newErrors.approxLostTime = 'Enter a valid date and time.';
      } else if (parsed.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
        newErrors.approxLostTime = 'Time cannot be in the future.';
      }
    }

    if (!formData.approxLostLocation.trim()) newErrors.approxLostLocation = 'Enter the location.';

    if (itemImage) {
      const imgErr = validateImageFile(itemImage, { required: false });
      if (imgErr) newErrors.itemImage = imgErr;
    }

    if (!isEmailVerified) {
      newErrors.emailOtp = 'Verify your email with the 6-digit OTP code before submitting.';
    }

    if (!acceptedRules) {
      newErrors.acceptedRules = 'Please read and accept the Rules & Guidelines before submitting.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setServerError('');

    if (!validateForm()) {
      sound.error();
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setUploadProgress(itemImage ? 0 : null);

    try {
      const result = await submitLostReport(
        { ...formData, itemImage, emailVerificationToken },
        { onUploadProgress: itemImage ? (pct) => setUploadProgress(pct) : undefined }
      );

      const confirmation = {
        type: 'lost',
        message: result?.message || 'Your report has been received.',
        referenceNumber: result?.referenceNumber || '',
        reportId: result?.reportId || '',
        submittedAt: new Date().toISOString(),
        itemCategory: formData.itemCategory,
      };

      try {
        sessionStorage.setItem('campusfind_last_confirmation', JSON.stringify(confirmation));
      } catch {
        // ignore storage errors
      }

      sound.stamp();
      navigate('/success', { state: confirmation, replace: true });
    } catch (err) {
      sound.error();
      setServerError(
        extractErrorMessage(err, 'Could not submit. Your details are saved — try again.')
      );
      if (err?.response?.status === 403) {
        setEmailVerificationToken('');
        setVerifiedEmail('');
      }
      window.scrollTo({ top: 80, behavior: 'smooth' });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="form-page-container animate-fade-in">
      <div className="form-nav-row">
        <Link to="/" className="back-link-btn">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back</span>
        </Link>
        <span className="status-badge status-submitted">
          <ShieldCheck size={12} aria-hidden="true" />
          <span>Private</span>
        </span>
      </div>

      <div className="form-main-card form-main-card-lost">
        <div className="live-meter-track" aria-hidden="true">
          <div className="live-meter-fill live-meter-brass" style={{ width: `${completionPct}%` }} />
        </div>

        <div className="form-body-pad">
          <header className="form-header">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="kicker">DOSSIER 01 &middot; LOST REPORT</span>
              <span className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--brass-text)' }}>
                {completionPct}% complete
              </span>
            </div>
            <h1 className="form-title">Report a lost item</h1>
            <p className="form-subtitle">Takes under 2 minutes. Never shown publicly.</p>
            <FormSectionIndicator steps={FORM_STEPS} completed={completedSections} />
          </header>

          <ErrorMessage
            title="Could not submit"
            message={serverError}
            onDismiss={() => setServerError('')}
          />

          {errorKeys.length > 0 && (
            <div
              ref={errorSummaryRef}
              tabIndex={-1}
              className="error-summary-box animate-fade-in"
              role="alert"
              aria-labelledby="lost-error-summary-title"
            >
              <div className="error-summary-header">
                <AlertCircle size={18} aria-hidden="true" />
                <h2 id="lost-error-summary-title" className="error-summary-title">
                  Fix {errorKeys.length} {errorKeys.length === 1 ? 'field' : 'fields'} below
                </h2>
              </div>
              <ul className="error-summary-list">
                {errorKeys.map((key) => (
                  <li key={key}>
                    <a href={`#${key}`} className="error-summary-anchor">{errors[key]}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <section className="form-section" aria-labelledby="lost-sec-student">
              <h2 className="form-section-title" id="lost-sec-student">
                <span className="section-icon-wrap icon-brass" aria-hidden="true"><User size={16} /></span>
                <span>1. Your details</span>
              </h2>
              <div className="form-grid form-grid-2">
                <FormField id="studentName" label="Full name" value={formData.studentName} onChange={handleChange} error={errors.studentName} required maxLength={120} placeholder="Aarav Patel" autoComplete="name" disabled={isSubmitting} />
                <FormField id="studentRollNumber" label="Roll number" value={formData.studentRollNumber} onChange={handleChange} error={errors.studentRollNumber} required maxLength={40} placeholder="22CS104" disabled={isSubmitting} />
                <FormField id="studentEmail" label="College email" type="email" value={formData.studentEmail} onChange={handleChange} error={errors.studentEmail} required maxLength={180} placeholder="you@campus.edu" autoComplete="email" disabled={isSubmitting} />
                <FormField id="studentPhone" label="Phone" type="tel" value={formData.studentPhone} onChange={handleChange} error={errors.studentPhone} required maxLength={20} placeholder="+91 98765 43210" autoComplete="tel" disabled={isSubmitting} />
              </div>

              <EmailOtpVerification
                email={formData.studentEmail}
                purpose="lost"
                verificationToken={emailVerificationToken}
                verifiedEmail={verifiedEmail}
                error={errors.emailOtp}
                disabled={isSubmitting}
                onVerified={({ email, token }) => {
                  setVerifiedEmail(email);
                  setEmailVerificationToken(token);
                  setErrors((prev) => ({ ...prev, emailOtp: '' }));
                }}
                onReset={() => {
                  setVerifiedEmail('');
                  setEmailVerificationToken('');
                }}
              />
            </section>

            <section className="form-section" aria-labelledby="lost-sec-item">
              <h2 className="form-section-title" id="lost-sec-item">
                <span className="section-icon-wrap icon-forest" aria-hidden="true"><Package size={16} /></span>
                <span>2. Item details</span>
              </h2>
              <div className="form-grid form-grid-2">
                <FormField id="itemName" label="Item name" value={formData.itemName} onChange={handleChange} error={errors.itemName} required maxLength={140} placeholder="Navy laptop bag" disabled={isSubmitting} />
                <FormField id="itemCategory" label="Category" type="select" value={formData.itemCategory} onChange={handleChange} error={errors.itemCategory} required options={ITEM_CATEGORIES} placeholder="Choose..." disabled={isSubmitting} />
              </div>
              <div style={{ marginTop: '1.1rem' }}>
                <FormField id="itemCharacteristics" label="Unique clues" type="textarea" rows={3} value={formData.itemCharacteristics} onChange={handleChange} error={errors.itemCharacteristics} required maxLength={1500} placeholder="Color, stickers, scratches, brand, or contents (no PINs)." disabled={isSubmitting} />
              </div>
            </section>

            <section className="form-section" aria-labelledby="lost-sec-when">
              <h2 className="form-section-title" id="lost-sec-when">
                <span className="section-icon-wrap icon-olive" aria-hidden="true"><Calendar size={16} /></span>
                <span>3. When &amp; where</span>
              </h2>
              <div className="form-grid form-grid-2">
                <FormField id="approxLostTime" label="Approximate time" type="datetime-local" value={formData.approxLostTime} onChange={handleChange} error={errors.approxLostTime} required max={getMaxLocalDateTime()} disabled={isSubmitting} />
                <div>
                  <FormField id="approxLostLocation" label="Location" value={formData.approxLostLocation} onChange={handleChange} error={errors.approxLostLocation} required maxLength={240} placeholder="Library, 2nd floor" disabled={isSubmitting} />
                  <div className="quick-chips-row" role="group" aria-label="Quick campus locations">
                    {QUICK_LOCATIONS.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        className={`quick-chip ${formData.approxLostLocation === loc ? 'is-selected' : ''}`}
                        onClick={() => {
                          sound.tick();
                          setFormData((prev) => ({ ...prev, approxLostLocation: loc }));
                          if (errors.approxLostLocation) setErrors((prev) => ({ ...prev, approxLostLocation: '' }));
                        }}
                        disabled={isSubmitting}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="form-section" aria-labelledby="lost-sec-photo" style={{ borderBottom: 'none', marginBottom: '0.75rem' }}>
              <h2 className="form-section-title" id="lost-sec-photo">
                <span className="section-icon-wrap icon-brass" aria-hidden="true"><Camera size={16} /></span>
                <span>4. Photo (optional)</span>
              </h2>
              <FileUpload
                id="itemImage"
                label="Reference photo"
                file={itemImage}
                onChange={(file) => {
                  sound.paper();
                  setItemImage(file);
                }}
                onRemove={() => setItemImage(null)}
                onValidationError={(msg) => setErrors((prev) => ({ ...prev, itemImage: msg }))}
                error={errors.itemImage}
                disabled={isSubmitting}
                helpText="PNG, JPEG, or WebP · max 5 MB"
              />
            </section>

            <WhatHappensNext variant="lost" />

            <div className="rules-agree-wrap">
              <label className={`rules-agree-box ${errors.acceptedRules ? 'has-error' : ''}`} htmlFor="acceptedRules">
                <input
                  id="acceptedRules"
                  type="checkbox"
                  checked={acceptedRules}
                  onChange={(e) => {
                    sound.tick();
                    setAcceptedRules(e.target.checked);
                    if (errors.acceptedRules) setErrors((prev) => ({ ...prev, acceptedRules: '' }));
                  }}
                  disabled={isSubmitting}
                />
                <span>
                  I have read and agree to the{' '}
                  <Link to="/rules" target="_blank" rel="noopener noreferrer" className="rules-agree-link">
                    Rules &amp; Guidelines
                  </Link>{' '}
                  for requesting a lost item.
                </span>
              </label>
              {errors.acceptedRules && (
                <div className="error-text" role="alert" style={{ marginTop: '0.4rem' }}>
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{errors.acceptedRules}</span>
                </div>
              )}
            </div>

            {uploadProgress !== null && (
              <div className="upload-progress-wrap" role="status" aria-live="polite">
                <div className="upload-progress-meta">
                  <span>Uploading photo...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="upload-progress-track">
                  <div className="upload-progress-fill" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}

            <div className="form-submit-row">
              <Button
                type="submit"
                variant="brass"
                loading={isSubmitting}
                loadingText={uploadProgress !== null && uploadProgress < 100 ? `Uploading ${uploadProgress}%` : 'Submitting...'}
                disabled={isSubmitting}
                icon={Send}
                className="btn-lg btn-magnetic"
              >
                Submit Lost Report
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
