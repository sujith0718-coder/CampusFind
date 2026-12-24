import React from 'react';
import { ChevronRight, Check } from 'lucide-react';

export function FormSectionIndicator({ steps, completed = [] }) {
  if (!steps || steps.length === 0) return null;

  return (
    <div className="form-steps-indicator" aria-label="Form progress">
      {steps.map((step, index) => {
        const isDone = Boolean(completed[index]);
        return (
          <React.Fragment key={step}>
            <span className={`step-pill ${isDone ? 'is-done' : ''}`}>
              <span className="step-pill-number" aria-hidden="true">
                {isDone ? <Check size={11} strokeWidth={3} /> : index + 1}
              </span>
              <span>{step}</span>
            </span>
            {index < steps.length - 1 && (
              <ChevronRight size={13} className="step-separator" aria-hidden="true" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
