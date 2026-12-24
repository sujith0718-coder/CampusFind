import React, { useEffect, useState } from 'react';
import { ImageOff, Loader2, Lock } from 'lucide-react';
import { fetchEvidenceImageUrl } from '../api/adminApi';

/**
 * Securely loads an admin-only evidence image using the Authorization Bearer header.
 * Never embeds JWT tokens in query strings or exposes raw file paths publicly.
 */
export function SecureEvidenceImage({ filename, label = 'Evidence Photo' }) {
  const [state, setState] = useState({ status: 'idle', url: null, error: '' });

  useEffect(() => {
    if (!filename) {
      setState({ status: 'empty', url: null, error: '' });
      return undefined;
    }

    const controller = new AbortController();
    let objectUrl = null;
    setState({ status: 'loading', url: null, error: '' });

    fetchEvidenceImageUrl(filename, { signal: controller.signal })
      .then((url) => {
        objectUrl = url;
        setState({ status: 'loaded', url, error: '' });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg =
          err?.response?.status === 404
            ? 'Image file is not available in current storage.'
            : 'Could not load protected evidence photo.';
        setState({ status: 'error', url: null, error: msg });
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [filename]);

  if (!filename) {
    return (
      <div className="evidence-frame">
        <div className="evidence-frame-header">
          <span>{label}</span>
          <span>No attachment</span>
        </div>
        <div className="evidence-placeholder">
          <ImageOff size={20} aria-hidden="true" />
          <span>No photo attached to this record.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="evidence-frame">
      <div className="evidence-frame-header">
        <span>{label}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Lock size={11} aria-hidden="true" />
          <span>Protected</span>
        </span>
      </div>
      {state.status === 'loading' && (
        <div className="evidence-placeholder" role="status">
          <Loader2 size={20} className="spinner" aria-hidden="true" />
          <span>Decrypting attachment...</span>
        </div>
      )}
      {state.status === 'loaded' && state.url && (
        <img src={state.url} alt={label} className="evidence-img" />
      )}
      {state.status === 'error' && (
        <div className="evidence-placeholder" role="note">
          <ImageOff size={20} aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}
    </div>
  );
}

