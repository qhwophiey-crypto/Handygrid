/**
 * Owner: Member 2 (Design System)
 * Purpose: Illustrative image slot. Renders a real image when `src` is supplied,
 * otherwise a tasteful icon-based placeholder. Swap in licensed photography later
 * by passing `src` and a descriptive `alt`.
 */
import React from 'react';
import Icon from './Icon.jsx';

export default function VisualPlaceholder({
  src,
  alt = '',
  icon = 'image',
  tone = 1,
  label,
  className = '',
  ratio,
  children,
}) {
  const style = ratio ? { aspectRatio: ratio } : undefined;

  if (src) {
    return (
      <div className={`hg-visual ${className}`} style={style}>
        <img src={src} alt={alt} loading="lazy" />
        {children}
      </div>
    );
  }

  return (
    <div
      className={`hg-visual hg-visual-tone-${tone} ${className}`}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      <span className="hg-visual-icon">
        <Icon name={icon} />
      </span>
      {children}
    </div>
  );
}
