/**
 * Owner: Member 2 (Design System)
 * Purpose: Reusable status badge (sample data, platform approval, info, neutral, prototype).
 * Booking, payment and dispute states can be added as variants when the portals are built.
 */
import React from 'react';
import Icon from './Icon.jsx';

const presets = {
  sample: { className: 'hg-badge-sample', icon: 'clipboard-data', text: 'Sample' },
  approved: { className: 'hg-badge-approved', icon: 'patch-check-fill', text: 'Approved provider' },
  info: { className: 'hg-badge-info', icon: null, text: '' },
  neutral: { className: 'hg-badge-neutral', icon: null, text: '' },
  prototype: { className: 'hg-badge-prototype', icon: 'tools', text: 'Prototype' },
};

export default function StatusBadge({ variant = 'neutral', icon, children, className = '', title }) {
  const preset = presets[variant] || presets.neutral;
  const iconName = icon === undefined ? preset.icon : icon;
  return (
    <span className={`hg-badge ${preset.className} ${className}`} title={title}>
      {iconName && <Icon name={iconName} />}
      {children || preset.text}
    </span>
  );
}
