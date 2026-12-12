/**
 * Owner: Member 2 (Design System)
 * Purpose: Reusable notice/alert banner for info, sample-data, success and error messages.
 *
 * Variants: 'info' | 'sample' | 'success' | 'danger' | 'neutral'
 * Use `live` to announce dynamic messages to assistive technology.
 */
import React, { forwardRef } from 'react';
import Icon from './Icon.jsx';

const defaultIcons = {
  info: 'info-circle-fill',
  sample: 'clipboard-data',
  success: 'check-circle-fill',
  danger: 'exclamation-triangle-fill',
  neutral: 'info-circle',
};

const AlertBanner = forwardRef(function AlertBanner(
  { variant = 'info', title, icon, live = false, className = '', children, id, tabIndex },
  ref
) {
  const role = live ? (variant === 'danger' ? 'alert' : 'status') : undefined;
  return (
    <div
      ref={ref}
      id={id}
      tabIndex={tabIndex}
      className={`hg-notice hg-notice-${variant} ${className}`}
      role={role}
      aria-live={live ? (variant === 'danger' ? 'assertive' : 'polite') : undefined}
    >
      <Icon name={icon || defaultIcons[variant]} />
      <div className="flex-grow-1">
        {title && <strong className="hg-notice-title">{title}</strong>}
        {children}
      </div>
    </div>
  );
});

export default AlertBanner;
