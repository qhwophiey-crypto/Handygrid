/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Administrator overview dashboard — entry point of the Administration
 * Portal. Renders the bookings overview card (summary + status donut),
 * then the remaining KPI grid from the admin service layer.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import usePageMeta from '../../hooks/usePageMeta.js';
import { fetchDashboardStats } from '../../services/adminService.js';
import { formatCedis } from '../../utils/format.js';
import Icon from '../../components/common/Icon.jsx';
import StatCard from '../../components/admin/StatCard.jsx';

export default function AdminDashboardPage() {
  usePageMeta({
    title: 'Dashboard Overview — Administration',
    description: 'HandyGrid Administration Portal overview for marketplace operators.',
  });

  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchDashboardStats()
      .then((data) => { if (!cancelled) setStats(data); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, []);

  const bookingSegments = [
    { key: 'pending', label: 'Pending', hint: 'awaiting provider', value: stats?.pendingBookings ?? 0, color: '#ffa319', icon: 'clock' },
    { key: 'active', label: 'Active', hint: 'in progress', value: stats?.activeBookings ?? 0, color: '#33c2ff', icon: 'geo-alt' },
    { key: 'completed', label: 'Completed', hint: 'finished jobs', value: stats?.completedBookings ?? 0, color: '#2f5aa8', icon: 'check2-circle' },
    { key: 'cancelled', label: 'Cancelled', hint: 'called off', value: stats?.cancelledBookings ?? 0, color: '#ff1943', icon: 'x-circle' },
  ];
  const bookingTotal = bookingSegments.reduce((sum, segment) => sum + segment.value, 0);
  const DONUT_C = 2 * Math.PI * 70;
  let donutCursor = 0;

  return (
    <div>
      {error && (
        <div className="alert alert-danger d-flex align-items-start gap-2" role="alert">
          <Icon name="exclamation-triangle" className="mt-1" />
          <span>{error}</span>
        </div>
      )}

      {!stats && !error && (
        <p className="text-secondary" aria-live="polite">
          <Icon name="hourglass-split" className="me-2" />
          Loading platform statistics…
        </p>
      )}

      {stats && (
        <>
          <div className="hg-admin-panel hg-admin-overview-card mb-4">
            <div className="hg-admin-overview-left">
              <h3 className="hg-admin-overview-title">Bookings overview</h3>
              <p className="hg-admin-overview-value">{stats.totalBookings.toLocaleString()}</p>
              <p className="hg-admin-overview-sub">total bookings across HandyGrid</p>
              <div className="hg-admin-overview-trend">
                <span className="hg-admin-overview-trend-icon">
                  <Icon name="graph-up-arrow" />
                </span>
                <div>
                  <p className="hg-admin-overview-trend-value">
                    {stats.activeBookings.toLocaleString()} active bookings
                  </p>
                  <p className="hg-admin-overview-trend-label">in progress right now</p>
                </div>
              </div>
              <div className="hg-admin-overview-actions">
                <Link to="/admin/verification" className="btn hg-btn-outline">
                  Verification queue
                </Link>
                <Link to="/admin/bookings" className="btn hg-btn-primary">
                  Review bookings
                </Link>
              </div>
            </div>
            <div className="hg-admin-overview-right">
              <div className="hg-admin-donut-wrap">
                <svg
                  className="hg-admin-donut"
                  viewBox="0 0 180 180"
                  role="img"
                  aria-label={`Booking status distribution: ${bookingSegments.map((s) => `${s.label} ${s.value}`).join(', ')}`}
                >
                  <circle cx="90" cy="90" r="70" fill="none" stroke="var(--hg-bg-muted)" strokeWidth="26" />
                  {bookingSegments.map((segment) => {
                    const length = bookingTotal ? (segment.value / bookingTotal) * DONUT_C : 0;
                    const dashOffset = -donutCursor;
                    donutCursor += length;
                    return (
                      <circle
                        key={segment.key}
                        cx="90"
                        cy="90"
                        r="70"
                        fill="none"
                        stroke={segment.color}
                        strokeWidth="26"
                        strokeDasharray={`${length} ${DONUT_C - length}`}
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 90 90)"
                      />
                    );
                  })}
                </svg>
                <ul className="hg-admin-donut-legend">
                  {bookingSegments.map((segment) => (
                    <li key={segment.key} className="hg-admin-donut-item">
                      <span className="hg-admin-donut-avatar">
                        <Icon name={segment.icon} />
                      </span>
                      <span className="hg-admin-donut-labels">
                        <span className="hg-admin-donut-label">{segment.label}</span>
                        <span className="hg-admin-donut-hint">{segment.hint}</span>
                      </span>
                      <span className="hg-admin-donut-stat">
                        <span className="hg-admin-donut-count">{segment.value.toLocaleString()}</span>
                        <span className="hg-admin-donut-pct">
                          {bookingTotal ? Math.round((segment.value / bookingTotal) * 100) : 0}%
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="hg-admin-stat-grid">
            <StatCard label="Total customers" value={stats.totalCustomers.toLocaleString()} icon="people" />
            <StatCard label="Total providers" value={stats.totalProviders.toLocaleString()} icon="person-badge" />
            <StatCard label="Verified providers" value={stats.verifiedProviders.toLocaleString()} icon="person-check" tone="success" />
            <StatCard label="Pending verification" value={stats.pendingProviders.toLocaleString()} icon="hourglass-split" tone="warning" to="/admin/verification" />
            <StatCard label="Rejected providers" value={stats.rejectedProviders.toLocaleString()} icon="person-x" tone="danger" />

            <StatCard label="Total revenue" value={formatCedis(stats.totalRevenue)} icon="wallet2" tone="brand" />
            <StatCard label="Total commission" value={formatCedis(stats.totalCommission)} icon="percent" tone="brand" />
            <StatCard label="Pending payouts" value={formatCedis(stats.pendingPayouts)} icon="cash-coin" tone="warning" />
            <StatCard label="Open disputes" value={stats.openDisputes.toLocaleString()} icon="life-preserver" tone="danger" to="/admin/disputes" />
          </div>
        </>
      )}
    </div>
  );
}