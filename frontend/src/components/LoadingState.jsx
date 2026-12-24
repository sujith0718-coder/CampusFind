import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading casebook records...' }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <Loader2 className="spinner" size={32} aria-hidden="true" />
      <p style={{ fontWeight: 600, fontSize: '0.96rem' }}>{message}</p>
    </div>
  );
}
