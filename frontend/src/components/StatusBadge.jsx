import React from 'react';
import { getStatusMeta } from '../utils/constants';

export function StatusBadge({ status }) {
  const meta = getStatusMeta(status);
  return (
    <span className={`status-badge status-${meta.tone}`} title={meta.description || meta.label}>
      <span className="badge-dot" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

