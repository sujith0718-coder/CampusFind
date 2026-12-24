import React from 'react';
import { ArrowRight, Hash, UserCheck, Trash2, Building2 } from 'lucide-react';

export function WhatHappensNext({ variant = 'lost' }) {
  const isFound = variant === 'found';

  return (
    <div className="whn-strip" aria-label="What happens next">
      <div className="whn-chip">
        <Hash size={14} aria-hidden="true" />
        <span>Ref # issued</span>
      </div>
      <ArrowRight size={13} className="whn-arrow" aria-hidden="true" />
      <div className="whn-chip">
        {isFound ? <Building2 size={14} aria-hidden="true" /> : <UserCheck size={14} aria-hidden="true" />}
        <span>{isFound ? "Submit to Students' Union Room (2h)" : 'Private staff review'}</span>
      </div>
      <ArrowRight size={13} className="whn-arrow" aria-hidden="true" />
      <div className="whn-chip">
        <Trash2 size={14} aria-hidden="true" />
        <span>Purged on return</span>
      </div>
    </div>
  );
}
