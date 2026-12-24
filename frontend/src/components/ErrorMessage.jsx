import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function ErrorMessage({ message, title = 'There is a problem', onDismiss }) {
  if (!message) return null;

  return (
    <div className="alert-box alert-danger" role="alert">
      <AlertTriangle className="alert-icon" size={19} aria-hidden="true" />
      <div className="alert-content">
        <strong>{title}</strong>
        <p style={{ marginTop: '0.2rem' }}>{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          className="alert-close-btn"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
