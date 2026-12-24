import React, { useState, useEffect } from 'react';
import { Mail, CheckCircle2, AlertCircle, Send, RefreshCw, ShieldCheck } from 'lucide-react';
import { requestEmailOtp, verifyEmailOtp, extractErrorMessage } from '../api/apiClient';
import { validateEmail } from '../utils/constants';
import { Button } from './Button';
import { sound } from '../utils/sounds';

/**
 * Reusable Email OTP Verification panel for Lost and Found submission forms.
 * Keeps state strictly tied to the current email value; editing email resets verification.
 */
export function EmailOtpVerification({
  email,
  purpose,
  verificationToken,
  verifiedEmail,
  onVerified,
  onReset,
  disabled = false,
  error: externalError = '',
}) {
  const [step, setStep] = useState('idle'); // idle | sent
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [localError, setLocalError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const normalizedEmail = (email || '').trim().toLowerCase();
  const isVerified = Boolean(
    verificationToken && verifiedEmail && normalizedEmail && verifiedEmail === normalizedEmail
  );

  // Reset UI if email changed after sending/verifying
  useEffect(() => {
    if (verifiedEmail && normalizedEmail !== verifiedEmail) {
      onReset();
      setStep('idle');
      setCode('');
      setStatusMessage('');
    }
  }, [normalizedEmail, verifiedEmail, onReset]);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendOtp = async () => {
    setLocalError('');
    setStatusMessage('');

    const emailErr = validateEmail(email);
    if (emailErr) {
      sound.error();
      setLocalError(emailErr);
      return;
    }

    setSending(true);
    try {
      const res = await requestEmailOtp({ email, purpose });
      sound.paper();
      setStep('sent');
      setCode('');
      setCooldown(res?.cooldownSeconds || 60);
      setStatusMessage(res?.message || '6-digit code sent to your email.');
    } catch (err) {
      sound.error();
      if (err?.response?.data?.retryAfterSeconds) {
        setCooldown(err.response.data.retryAfterSeconds);
      }
      setLocalError(extractErrorMessage(err, 'Could not send verification code. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    setLocalError('');
    setStatusMessage('');

    if (!/^\d{6}$/.test(code.trim())) {
      sound.error();
      setLocalError('Enter the 6-digit code from your email.');
      return;
    }

    setVerifying(true);
    try {
      const res = await verifyEmailOtp({ email, purpose, code });
      if (res?.verificationToken) {
        sound.check();
        onVerified({
          email: normalizedEmail,
          token: res.verificationToken,
        });
        setStatusMessage('Email verified.');
      } else {
        throw new Error('Missing verification token');
      }
    } catch (err) {
      sound.error();
      setLocalError(extractErrorMessage(err, 'Incorrect or expired code. Please try again.'));
    } finally {
      setVerifying(false);
    }
  };

  const displayError = localError || externalError;

  if (isVerified) {
    return (
      <div className="otp-verified-box animate-fade-in" role="status" aria-live="polite">
        <div className="otp-verified-left">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Email verified</strong>
            <span className="otp-verified-email">{verifiedEmail}</span>
          </div>
        </div>
        <button
          type="button"
          className="otp-change-btn"
          onClick={() => {
            sound.tick();
            onReset();
            setStep('idle');
            setCode('');
            setStatusMessage('');
            setLocalError('');
          }}
          disabled={disabled}
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className={`otp-panel ${displayError ? 'has-error' : ''}`} id="emailOtp">
      <div className="otp-panel-header">
        <span className="otp-panel-title">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>Email OTP Verification</span>
        </span>
        <span className="field-tag field-tag-required">Required</span>
      </div>

      <p className="otp-panel-hint">
        {step === 'sent'
          ? 'Enter the 6-digit code sent to your email (expires in 10 min).'
          : 'Verify your email with a one-time code before submitting.'}
      </p>

      {step === 'idle' ? (
        <div className="otp-action-row">
          <span className="otp-target-preview">
            <Mail size={14} aria-hidden="true" />
            <span>{normalizedEmail || 'Enter your email above first'}</span>
          </span>
          <Button
            type="button"
            variant="secondary"
            className="btn-sm"
            icon={Send}
            loading={sending}
            loadingText="Sending..."
            disabled={disabled || sending || cooldown > 0 || !normalizedEmail}
            onClick={handleSendOtp}
          >
            {cooldown > 0 ? `Wait ${cooldown}s` : 'Send OTP'}
          </Button>
        </div>
      ) : (
        <div className="otp-verify-grid">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
              setCode(digits);
              if (localError) setLocalError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleVerifyOtp();
              }
            }}
            placeholder="000000"
            className="form-control otp-code-input"
            aria-label="6-digit verification code"
            disabled={disabled || verifying}
          />
          <Button
            type="button"
            variant="primary"
            className="btn-sm"
            loading={verifying}
            loadingText="Checking..."
            disabled={disabled || verifying || code.length !== 6}
            onClick={handleVerifyOtp}
          >
            Verify Code
          </Button>
          <button
            type="button"
            className="btn btn-ghost btn-sm otp-resend-btn"
            disabled={disabled || sending || cooldown > 0}
            onClick={handleSendOtp}
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}</span>
          </button>
        </div>
      )}

      {statusMessage && !displayError && (
        <div className="otp-status-note" role="status">
          {statusMessage}
        </div>
      )}

      {displayError && (
        <div className="error-text" role="alert" style={{ marginTop: '0.5rem' }}>
          <AlertCircle size={14} aria-hidden="true" />
          <span>{displayError}</span>
        </div>
      )}
    </div>
  );
}
