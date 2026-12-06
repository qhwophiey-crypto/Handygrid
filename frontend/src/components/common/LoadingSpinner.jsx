/**
 * Owner: Member 2 (Design System)
 * Purpose: Reusable Bootstrap 5 loading spinner with an accessible label.
 */
import React from 'react';

export default function LoadingSpinner({ label = 'Loading…', size = 'md', className = '', inline = false }) {
  const spinner = (
    <span
      className={`spinner-border ${size === 'sm' ? 'spinner-border-sm' : ''} text-primary`}
      role="status"
      aria-hidden={inline ? 'true' : undefined}
    >
      {!inline && <span className="visually-hidden">{label}</span>}
    </span>
  );

  if (inline) return spinner;

  return <div className={`d-flex justify-content-center py-4 ${className}`}>{spinner}</div>;
}
