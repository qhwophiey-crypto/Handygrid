/**
 * Owner: Member 2 (Design System)
 * Purpose: Thin wrapper around Bootstrap Icons. Icons are decorative by default;
 * pass `label` to expose an accessible name when the icon conveys meaning on its own.
 */
import React from 'react';

export default function Icon({ name, label, className = '' }) {
  if (label) {
    return <i className={`bi bi-${name} ${className}`} role="img" aria-label={label} />;
  }
  return <i className={`bi bi-${name} ${className}`} aria-hidden="true" />;
}
