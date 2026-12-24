import React from 'react';
import { Loader2 } from 'lucide-react';

export function Button({
  children,
  type = 'button',
  variant = 'primary',
  fullWidth = false,
  loading = false,
  loadingText = 'Submitting...',
  disabled = false,
  onClick,
  icon: Icon,
  className = '',
  'aria-label': ariaLabel,
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} ${fullWidth ? 'btn-full' : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {loading ? (
        <>
          <Loader2 className="spinner" size={17} aria-hidden="true" />
          <span>{loadingText}</span>
        </>
      ) : (
        <>
          {Icon && <Icon size={17} aria-hidden="true" />}
          <span>{children}</span>
        </>
      )}
    </button>
  );
}
