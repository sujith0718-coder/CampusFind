import React, { useRef, useState, useEffect } from 'react';
import { UploadCloud, X, RefreshCw, CheckCircle2, AlertCircle, FileImage } from 'lucide-react';
import { validateImageFile } from '../utils/constants';
import { sound } from '../utils/sounds';

export function FileUpload({
  id,
  label,
  file,
  onChange,
  onRemove,
  onValidationError,
  error,
  required = false,
  accept = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
  helpText = 'PNG, JPEG, or WebP up to 5 MB',
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (file && file instanceof File && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    }
    setPreviewUrl(null);
    return undefined;
  }, [file]);

  const handleSelectedFile = (candidate) => {
    if (!candidate) return;
    const validationErr = validateImageFile(candidate, { required });
    if (validationErr) {
      sound.error();
      if (inputRef.current) inputRef.current.value = '';
      if (onValidationError) {
        onValidationError(validationErr);
      }
      onRemove();
      return;
    }
    if (onValidationError) onValidationError('');
    onChange(candidate);
  };

  const handleBoxClick = () => {
    if (!disabled && inputRef.current) {
      inputRef.current.click();
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleSelectedFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!disabled && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleRemove = (e) => {
    if (e) e.stopPropagation();
    if (inputRef.current) inputRef.current.value = '';
    if (onValidationError) onValidationError('');
    onRemove();
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className={`form-group ${error ? 'has-form-error' : ''}`}>
      <div className="label-row">
        <label className="form-label" htmlFor={id}>
          {label}
          {required && (
            <span className="required-star" aria-hidden="true" title="Required field">
              *
            </span>
          )}
        </label>
        {file ? (
          <span className="file-status-badge">
            <CheckCircle2 size={13} aria-hidden="true" />
            <span>Attached</span>
          </span>
        ) : (
          <span className={`field-tag ${required ? 'field-tag-required' : ''}`} aria-hidden="true">
            {required ? 'Required' : 'Optional'}
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        id={id}
        name={id}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        disabled={disabled}
        style={{ display: 'none' }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : `${id}-help`}
      />

      {!file ? (
        <div
          className={`file-upload-box ${error ? 'has-error' : ''} ${isDragOver ? 'is-drag-over' : ''}`}
          onClick={handleBoxClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${label}. Choose or drag a PNG, JPEG, or WebP image under 5 MB.`}
          onKeyDown={(e) => {
            if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              handleBoxClick();
            }
          }}
        >
          <div className="upload-icon-wrap" aria-hidden="true">
            <UploadCloud size={22} />
          </div>
          <div className="upload-cta-text">
            <span className="upload-cta-primary">Choose a photo</span> or drag and drop
          </div>
          <p id={`${id}-help`} className="upload-constraints-text">{helpText}</p>
        </div>
      ) : (
        <div className="file-preview-card animate-fade-in">
          <div className="file-preview-content">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Preview of ${file.name}`}
                className="file-preview-thumbnail"
              />
            ) : (
              <div className="upload-icon-wrap" aria-hidden="true">
                <FileImage size={22} />
              </div>
            )}

            <div className="file-preview-details">
              <span className="file-preview-filename" title={file.name}>
                {file.name}
              </span>
              <span className="file-preview-size">
                {formatFileSize(file.size)} &bull; Ready to submit
              </span>
            </div>
          </div>

          <div className="file-preview-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleBoxClick}
              disabled={disabled}
              aria-label={`Replace ${label}`}
            >
              <RefreshCw size={13} aria-hidden="true" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              className="btn btn-danger-link btn-sm"
              onClick={handleRemove}
              disabled={disabled}
              aria-label={`Remove ${label}`}
            >
              <X size={14} aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div id={`${id}-error`} className="error-text" role="alert">
          <AlertCircle size={14} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
