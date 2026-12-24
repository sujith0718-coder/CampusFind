import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';

/**
 * Interactive card wrapper with a subtle GPU-composited cursor-follow spotlight sheen.
 */
export function SpotlightLink({ to, className = '', onClick, children }) {
  const handleMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }, []);

  return (
    <Link
      to={to}
      className={`spotlight-surface ${className}`}
      onMouseMove={handleMove}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}

