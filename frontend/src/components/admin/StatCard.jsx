/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Reusable KPI stat card for admin overview pages. Renders a labelled
 * metric with an icon, optional hint line, and optionally wraps the whole card
 * as a link into the module that owns the metric.
 */
import { Link } from 'react-router';
import Icon from '../common/Icon.jsx';

// Spotlight hover (app.scss .hg-spot): publish the pointer position on
// the card as --spot-x / --spot-y for the radial glow.
function handleSpotMove(event) {
  const card = event.currentTarget;
  const bounds = card.getBoundingClientRect();
  card.style.setProperty(
    '--spot-x',
    `${(((event.clientX - bounds.left) / bounds.width) * 100).toFixed(1)}%`,
  );
  card.style.setProperty(
    '--spot-y',
    `${(((event.clientY - bounds.top) / bounds.height) * 100).toFixed(1)}%`,
  );
}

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
      <Link to={to} className="hg-admin-stat hg-spot" onMouseMove={handleSpotMove}>
        {body}
      </Link>
    );
  }

  return (
    <div className="hg-admin-stat hg-spot" onMouseMove={handleSpotMove}>
      {body}
    </div>
  );
}
