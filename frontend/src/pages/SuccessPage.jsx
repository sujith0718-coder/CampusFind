import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  Home,
  Copy,
  Check,
  Printer,
  ShieldCheck,
  Building2,
  FileSearch,
  PackagePlus,
} from 'lucide-react';
import { sound } from '../utils/sounds';

export function SuccessPage() {
  const location = useLocation();
  const headingRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const confirmation = useMemo(() => {
    if (location.state && (location.state.message || location.state.referenceNumber)) {
      return location.state;
    }
    try {
      const saved = sessionStorage.getItem('campusfind_last_confirmation');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }, [location.state]);

  const isFound = confirmation?.type === 'found';
  const referenceNumber =
    confirmation?.referenceNumber ||
    (confirmation?.reportId ? `CF-L-${String(confirmation.reportId).slice(-6).toUpperCase()}` : '') ||
    (confirmation?.queryId ? `CF-F-${String(confirmation.queryId).slice(-6).toUpperCase()}` : '');

  useEffect(() => {
    document.title = isFound ? 'Found Item Logged — CampusFind' : 'Lost Report Filed — CampusFind';
    headingRef.current?.focus();
  }, [isFound]);

  const handleCopy = async () => {
    if (!referenceNumber) return;
    try {
      await navigator.clipboard.writeText(referenceNumber);
      sound.copy();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="success-layout animate-fade-in-up">
      <div className="success-panel" role="status" aria-live="polite">
        <div className="success-icon-circle draw-check-badge" aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" className="check-stroke" />
          </svg>
        </div>

        <h1 ref={headingRef} tabIndex={-1} className="success-headline" style={{ outline: 'none' }}>
          {isFound ? 'Found item logged' : 'Lost report filed'}
        </h1>
        <p className="success-submessage">
          {isFound
            ? "Save your code and submit the item to the Students' Union Administration Room within 2 hours."
            : 'Save your code — staff will reach out only on a match.'}
        </p>

        {referenceNumber && (
          <div className="reference-box animate-stamp-in">
            <span className="reference-box-label">Case Reference</span>
            <div className="reference-box-code-row">
              <span className="reference-box-code">{referenceNumber}</span>
              <button
                type="button"
                className={`copy-ref-btn ${copied ? 'is-copied' : ''}`}
                onClick={handleCopy}
                aria-label="Copy case reference number"
              >
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="success-body">
        {isFound ? (
          <div className="alert-box alert-warning" style={{ marginBottom: 0 }}>
            <Building2 size={18} className="alert-icon" aria-hidden="true" />
            <div className="alert-content">
              <strong>Submit within 2 hours</strong> to the <strong>Students&rsquo; Union Administration Room</strong> with ref <strong>{referenceNumber || 'above'}</strong>.
            </div>
          </div>
        ) : (
          <div className="alert-box alert-success" style={{ marginBottom: 0 }}>
            <ShieldCheck size={18} className="alert-icon" aria-hidden="true" />
            <div className="alert-content">
              <strong>Private &amp; confidential.</strong> Recovery isn’t guaranteed; data is purged once resolved.
            </div>
          </div>
        )}

        <div className="success-actions">
          <Link to="/" className="btn btn-primary btn-magnetic">
            <Home size={16} aria-hidden="true" />
            <span>Home</span>
          </Link>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            <span>Print</span>
          </button>
          <Link to={isFound ? '/report-lost' : '/report-found'} className="btn btn-secondary">
            {isFound ? <FileSearch size={16} aria-hidden="true" /> : <PackagePlus size={16} aria-hidden="true" />}
            <span>{isFound ? 'Lost an item?' : 'Found an item?'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
