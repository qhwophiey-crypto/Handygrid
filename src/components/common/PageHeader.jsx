/**
 * Owner: Member 2 (Design System)
 * Purpose: Interior page header band with optional breadcrumbs, eyebrow, lead text and actions.
 */
import React from 'react';
import { Link } from 'react-router-dom';

export function Breadcrumbs({ items }) {
  if (!items?.length) return null;
  return (
    <nav aria-label="Breadcrumb">
      <ol className="breadcrumb">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li
              key={item.label}
              className={`breadcrumb-item${isLast ? ' active' : ''}`}
              aria-current={isLast ? 'page' : undefined}
            >
              {isLast || !item.to ? item.label : <Link to={item.to}>{item.label}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function PageHeader({ eyebrow, title, lead, breadcrumbs, children, aside }) {
  return (
    <section className="page-header">
      <div className="container">
        <Breadcrumbs items={breadcrumbs} />
        <div className="row align-items-center g-4">
          <div className={aside ? 'col-lg-7' : 'col-lg-9'}>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h1 className="mb-3">{title}</h1>
            {lead && <p className="lead mb-0">{lead}</p>}
            {children && <div className="mt-4">{children}</div>}
          </div>
          {aside && <div className="col-lg-5">{aside}</div>}
        </div>
      </div>
    </section>
  );
}
