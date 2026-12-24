import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FormField } from '../components/FormField';
import { FileUpload } from '../components/FileUpload';
import { Button } from '../components/Button';
import { ErrorMessage } from '../components/ErrorMessage';
import { WhatHappensNext } from '../components/WhatHappensNext';
import { FormSectionIndicator } from '../components/FormSectionIndicator';
import { EmailOtpVerification } from '../components/EmailOtpVerification';
import { submitFoundQuery, extractErrorMessage } from '../api/apiClient';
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
  PackageCheck,
  MapPin,
  Camera,
  Send,
  ArrowLeft,
  Building2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

const FORM_STEPS = ['You', 'Item', 'Location', 'Photos'];

export function FoundQueryPage() {
  const navigate = useNavigate();
  const errorSummaryRef = useRef(null);
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    name: '',
    rollNumber: '',
    email: '',
    phone: '',
    itemName: '',
    category: '',
    characteristics: '',
    location: '',
  });

  const [itemImage, setItemImage] = useState(null);
  const [locationImage, setLocationImage] = useState(null);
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
      formData.email.trim().toLowerCase() === verifiedEmail
  );

  const completedSections = useMemo(
    () => [
      Boolean(
        formData.name.trim() &&
          formData.rollNumber.trim() &&
          formData.email.trim() &&
          formData.phone.trim() &&
          isEmailVerified
      ),
      Boolean(
        formData.itemName.trim() &&
          formData.category &&
          formData.characteristics.trim()
      ),
      Boolean(formData.location.trim()),
      Boolean(itemImage),
    ],
    [formData, itemImage, isEmailVerified]
  );

  const completionPct = useMemo(() => {
    const requiredValues = [
      formData.name.trim(),
      formData.rollNumber.trim(),
      formData.email.trim(),
      formData.phone.trim(),
      isEmailVerified,
      formData.itemName.trim(),
      formData.category,
      formData.characteristics.trim(),
      formData.location.trim(),
      itemImage,
      acceptedRules,
    ];
    const done = requiredValues.filter(Boolean).length;
    return Math.round((done / requiredValues.length) * 100);
  }, [formData, itemImage, isEmailVerified, acceptedRules]);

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
        ? 'Error: Register a Found Item — CampusFind'
        : 'Register a Found Item — CampusFind';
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

    if (!formData.name.trim()) newErrors.name = 'Enter your full name.';
    if (!formData.rollNumber.trim()) newErrors.rollNumber = 'Enter your roll or staff ID.';

    const emailErr = validateEmail(formData.email);
    if (emailErr) newErrors.email = emailErr;

    const phoneErr = validatePhone(formData.phone);
    if (phoneErr) newErrors.phone = phoneErr;

    if (!formData.itemName.trim()) newErrors.itemName = 'Enter the item name.';
    if (!formData.category) newErrors.category = 'Choose a category.';
    if (!formData.characteristics.trim()) newErrors.characteristics = 'Add visible details.';
    if (!formData.location.trim()) newErrors.location = 'Enter where you found it.';

    const itemImgErr = validateImageFile(itemImage, { required: true });
    if (itemImgErr) newErrors.itemImage = itemImgErr;

    if (locationImage) {
      const locImgErr = validateImageFile(locationImage, { required: false });
      if (locImgErr) newErrors.locationImage = locImgErr;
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
    setUploadProgress(0);

    try {
      const result = await submitFoundQuery(
        { ...formData, itemImage, locationImage, emailVerificationToken },
        { onUploadProgress: (pct) => setUploadProgress(pct) }
      );

      const confirmation = {
        type: 'found',
        message: result?.message || "Query submitted. Submit the item to the Students' Union Administration Room within 2 hours.",
        referenceNumber: result?.referenceNumber || '',
        queryId: result?.queryId || '',
        submittedAt: new Date().toISOString(),
        itemCategory: formData.category,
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
        extractErrorMessage(err, 'Could not register item. Your details are saved — try again.')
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
        <span className="status-badge status-handover">
          <ShieldCheck size={12} aria-hidden="true" />
          <span>Protected</span>
        </span>
      </div>

      <div className="form-main-card form-main-card-found">
        <div className="live-meter-track" aria-hidden="true">
          <div className="live-meter-fill" style={{ width: `${completionPct}%` }} />
        </div>

        <div className="form-body-pad">
          <header className="form-header">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="kicker kicker-forest">DOSSIER 02 &middot; FOUND ITEM</span>
              <span className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--forest)' }}>
                {completionPct}% complete
              </span>
            </div>
            <h1 className="form-title">Register a found item</h1>
            <p className="form-subtitle">Log the item privately, then submit it within 2 hours.</p>
            <FormSectionIndicator steps={FORM_STEPS} completed={completedSections} />
          </header>

          <div className="handover-notice" role="note">
            <Building2 size={18} aria-hidden="true" />
            <div>
              <strong>2-Hour Handover Rule:</strong> Submit the physical item to the <strong>Students&rsquo; Union Administration Room</strong> within 2 hours of submitting this report.
            </div>
          </div>

          <ErrorMessage
            title="Could not register"
            message={serverError}
            onDismiss={() => setServerError('')}
          />

          {errorKeys.length > 0 && (
            <div
              ref={errorSummaryRef}
              tabIndex={-1}
              className="error-summary-box animate-fade-in"
              role="alert"
              aria-labelledby="found-error-summary-title"
            >
              <div className="error-summary-header">
                <AlertCircle size={18} aria-hidden="true" />
                <h2 id="found-error-summary-title" className="error-summary-title">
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
            <section className="form-section" aria-labelledby="found-sec-finder">
              <h2 className="form-section-title" id="found-sec-finder">
                <span className="section-icon-wrap icon-forest" aria-hidden="true"><User size={16} /></span>
                <span>1. Your details</span>
              </h2>
              <div className="form-grid form-grid-2">
                <FormField id="name" label="Full name" value={formData.name} onChange={handleChange} error={errors.name} required maxLength={120} placeholder="Priya Nair" autoComplete="name" disabled={isSubmitting} />
                <FormField id="rollNumber" label="Roll / Staff ID" value={formData.rollNumber} onChange={handleChange} error={errors.rollNumber} required maxLength={40} placeholder="22EE208" disabled={isSubmitting} />
                <FormField id="email" label="College email" type="email" value={formData.email} onChange={handleChange} error={errors.email} required maxLength={180} placeholder="you@campus.edu" autoComplete="email" disabled={isSubmitting} />
                <FormField id="phone" label="Phone" type="tel" value={formData.phone} onChange={handleChange} error={errors.phone} required maxLength={20} placeholder="+91 98765 12345" autoComplete="tel" disabled={isSubmitting} />
              </div>

              <EmailOtpVerification
                email={formData.email}
                purpose="found"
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

            <section className="form-section" aria-labelledby="found-sec-item">
              <h2 className="form-section-title" id="found-sec-item">
                <span className="section-icon-wrap icon-brass" aria-hidden="true"><PackageCheck size={16} /></span>
                <span>2. Item details</span>
              </h2>
              <div className="form-grid form-grid-2">
                <FormField id="itemName" label="Item name" value={formData.itemName} onChange={handleChange} error={errors.itemName} required maxLength={140} placeholder="Silver wristwatch" disabled={isSubmitting} />
                <FormField id="category" label="Category" type="select" value={formData.category} onChange={handleChange} error={errors.category} required options={ITEM_CATEGORIES} placeholder="Choose..." disabled={isSubmitting} />
              </div>
              <div style={{ marginTop: '1.1rem' }}>
                <FormField id="characteristics" label="Visible condition" type="textarea" rows={3} value={formData.characteristics} onChange={handleChange} error={errors.characteristics} required maxLength={1500} placeholder="Brand, color, or marks visible on the outside." disabled={isSubmitting} />
              </div>
            </section>

            <section className="form-section" aria-labelledby="found-sec-loc">
              <h2 className="form-section-title" id="found-sec-loc">
                <span className="section-icon-wrap icon-olive" aria-hidden="true"><MapPin size={16} /></span>
                <span>3. Where found</span>
              </h2>
              <FormField id="location" label="Location" value={formData.location} onChange={handleChange} error={errors.location} required maxLength={240} placeholder="Engineering Block, Lab 3 bench" disabled={isSubmitting} />
              <div className="quick-chips-row" role="group" aria-label="Quick campus locations">
                {QUICK_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    className={`quick-chip ${formData.location === loc ? 'is-selected' : ''}`}
                    onClick={() => {
                      sound.tick();
                      setFormData((prev) => ({ ...prev, location: loc }));
                      if (errors.location) setErrors((prev) => ({ ...prev, location: '' }));
                    }}
                    disabled={isSubmitting}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </section>

            <section className="form-section" aria-labelledby="found-sec-photos" style={{ borderBottom: 'none', marginBottom: '0.75rem' }}>
              <h2 className="form-section-title" id="found-sec-photos">
                <span className="section-icon-wrap icon-forest" aria-hidden="true"><Camera size={16} /></span>
                <span>4. Photos</span>
              </h2>
              <div className="form-grid form-grid-2">
                <FileUpload
                  id="itemImage"
                  label="Item photo"
                  file={itemImage}
                  onChange={(file) => {
                    sound.paper();
                    setItemImage(file);
                  }}
                  onRemove={() => setItemImage(null)}
                  onValidationError={(msg) => setErrors((prev) => ({ ...prev, itemImage: msg }))}
                  error={errors.itemImage}
                  required
                  disabled={isSubmitting}
                  helpText="Required · max 5 MB"
                />
                <FileUpload
                  id="locationImage"
                  label="Location photo"
                  file={locationImage}
                  onChange={(file) => {
                    sound.paper();
                    setLocationImage(file);
                  }}
                  onRemove={() => setLocationImage(null)}
                  onValidationError={(msg) => setErrors((prev) => ({ ...prev, locationImage: msg }))}
                  error={errors.locationImage}
                  disabled={isSubmitting}
                  helpText="Optional · max 5 MB"
                />
              </div>
            </section>

            <WhatHappensNext variant="found" />

            <div className="rules-agree-wrap">
              <label className={`rules-agree-box ${errors.acceptedRules ? 'has-error' : ''}`} htmlFor="acceptedRulesFound">
                <input
                  id="acceptedRulesFound"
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
                  and confirm I will submit the item within 2 hours.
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
                  <span>Uploading photos...</span>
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
                variant="primary"
                loading={isSubmitting}
                loadingText={uploadProgress !== null && uploadProgress < 100 ? `Uploading ${uploadProgress}%` : 'Registering...'}
                disabled={isSubmitting}
                icon={Send}
                className="btn-lg btn-magnetic"
              >
                Register Found Item
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
