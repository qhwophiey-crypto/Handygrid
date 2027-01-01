/**
 * Owner: Member 2 (Design System)
 * Purpose: Resilient image component with graceful avatar fallback matching handy-grid.
 */
import { useState } from 'react';

export function ResilientImage({
  src,
  alt,
  initials = 'HG',
  subtitle,
  className = '',
  loading,
  decoding,
}) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`d-flex flex-column align-items-center justify-content-center hg-avatar-fallback user-select-none w-100 h-100 ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-display fs-4 fw-bold text-hg-navy">{initials}</span>
        {subtitle && (
          <span className="mt-1 small fw-medium text-secondary px-3 text-center">
            {subtitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      decoding={decoding}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}

export default ResilientImage;
