/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Reusable KPI stat card for admin overview pages. Renders a labelled
 * metric with an icon, optional hint line, and optionally wraps the whole card
 * as a link into the module that owns the metric.
 */
import React from 'react';
import { Link } from 'react-router';
import Icon from '../common/Icon.jsx';

export default function StatCard({ label, value, icon, tone = 'brand', hint, to }) {
  const body = (
    <>
      <span className={`hg-admin-stat-icon is-${tone}`}>
        <Icon name={icon} />
      </span>
      <div className="min-w-0">
        <p className="hg-admin-stat-label">{label}</p>
        <p className="hg-admin-stat-value">{value}</p>
        {hint && <p className="hg-admin-stat-hint">{hint}</p>}
      </div>
    </>
  );

  if (to) {
    return (
      <Link to={to} className="hg-admin-stat">
        {body}
      </Link>
    );
  }

  return <div className="hg-admin-stat">{body}</div>;
}
