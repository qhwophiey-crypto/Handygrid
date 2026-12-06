/**
 * Owner: Member 2 (Design System)
 * Purpose: Consistent section heading (eyebrow + title + supporting text).
 */
import React from 'react';

export default function SectionHeading({ eyebrow, title, children, center = false, id, as: Tag = 'h2', className = '' }) {
  return (
    <div className={`section-heading ${center ? 'text-center' : ''} ${className}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <Tag id={id} className="mb-3">
        {title}
      </Tag>
      {children && <p className="lead">{children}</p>}
    </div>
  );
}
