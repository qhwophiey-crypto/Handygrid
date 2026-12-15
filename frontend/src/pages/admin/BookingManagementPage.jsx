/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Booking management — directory with status filter, status-history
 * detail, and escalate-to-dispute as the only mutating action. Administrators
 * cannot edit bookings directly (spec: no casual modification). Renders an
 * empty state until the bookings API is connected.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import {
  fetchBookings,
  escalateBookingToDispute,
  BOOKING_STATUSES,
} from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

const STATUS_TONE = {
  PENDING: 'warning', ACTIVE: 'brand', COMPLETED: 'success',
  CANCELLED: 'danger', DISPUTED: 'danger',
};

export default function BookingManagementPage() {
  usePageMeta({ title: 'Booking Management: Administration' });

  const { user } = useAdminAuth();
  const actor = user?.email || 'unknown';

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [escalatingId, setEscalatingId] = useState(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBookings(await fetchBookings('ALL'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (status !== 'ALL' && b.status !== status) return false;
      if (!q) return true;
      return [b.id, b.customer, b.provider, b.category, b.location]
        .some((v) => v.toLowerCase().includes(q));
    });
  }, [bookings, status, query]);

  const startEscalate = (booking) => {
    setEscalatingId(booking.id);
    setReason('');
    setError('');
  };

  const cancelEscalate = () => {
    setEscalatingId(null);
    setReason('');
    setError('');
  };

  const handleEscalate = async (booking) => {
    if (!reason.trim()) {
      setError('An escalation reason is required.');
      return;
    }
    setBusyId(booking.id);
    setError('');
    setNotice('');
    try {
      await escalateBookingToDispute(booking.id, reason, actor);
      setNotice(`${booking.id} escalated to dispute resolution. Recorded in the audit log.`);
      setEscalatingId(null);
      setReason('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      {error && (
        <div className="alert alert-danger d-flex align-items-start gap-2" role="alert">
          <Icon name="exclamation-triangle" className="mt-1" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-success d-flex align-items-start gap-2" role="status">
          <Icon name="check-circle" className="mt-1" />
          <span>{notice}</span>
        </div>
      )}

      <div className="hg-admin-panel">
        <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
          <div className="hg-admin-tabs" role="tablist" aria-label="Filter by status">
            {BOOKING_STATUSES.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={status === tab}
                className={`hg-admin-tab${status === tab ? ' is-active' : ''}`}
                onClick={() => setStatus(tab)}
              >
                {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <div className="hg-admin-search">
            <Icon name="search" />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search ID, customer, provider…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search bookings"
            />
          </div>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading bookings…
          </p>
        )}

        {!loading && rows.length === 0 && (
          <p className="text-secondary text-center py-4 mb-0">No bookings match your filters.</p>
        )}

        {!loading && rows.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {rows.map((booking) => (
              <li key={booking.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div>
                    <p className="fw-bold text-hg-navy mb-1">
                      <code>{booking.id}</code>{' '}
                      <span className={`hg-admin-status is-${STATUS_TONE[booking.status]}`}>
                        {booking.status}
                      </span>
                    </p>
                    <p className="small text-secondary mb-1">
                      <Icon name="person" className="me-1" />
                      {booking.customer} <Icon name="arrow-right" className="mx-1" /> {booking.provider}
                    </p>
                    <p className="small text-secondary mb-1">
                      <Icon name="briefcase" className="me-1" />
                      {booking.category} · {booking.scheduledAt} · {booking.location}
                    </p>
                    <p className="small text-secondary mb-0">
                      <Icon name="cash-coin" className="me-1" />
                      GH₵ {booking.amount.toFixed(2)}
                    </p>
                  </div>
                  <div className="d-flex flex-column gap-2 align-items-end">
                    <button
                      type="button"
                      className="btn btn-sm hg-btn-outline"
                      onClick={() => setExpandedId(expandedId === booking.id ? null : booking.id)}
                      aria-expanded={expandedId === booking.id}
                    >
                      <Icon name={expandedId === booking.id ? 'chevron-up' : 'chevron-down'} className="me-1" />
                      History
                    </button>
                    {['PENDING', 'ACTIVE'].includes(booking.status) && (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-outline"
                        onClick={() => (escalatingId === booking.id ? cancelEscalate() : startEscalate(booking))}
                        disabled={busyId === booking.id}
                      >
                        <Icon name="life-preserver" className="me-1" />
                        Escalate
                      </button>
                    )}
                  </div>
                </div>

                {expandedId === booking.id && (
                  <div className="mt-3 pt-3" style={{ borderTop: '1px solid var(--hg-border)' }}>
                    <p className="hg-admin-eyebrow mb-2">Status history</p>
                    <ol className="hg-admin-timeline mb-0">
                      {booking.history.map((entry, i) => (
                        <li key={`${booking.id}-${i}`}>
                          <span className={`hg-admin-status is-${STATUS_TONE[entry.status] || 'brand'}`}>
                            {entry.status}
                          </span>
                          <span className="small text-secondary ms-2">
                            {entry.at} · {entry.by}: {entry.note}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {escalatingId === booking.id && (
                  <div className="mt-3 p-3 rounded-3" style={{ backgroundColor: 'var(--hg-danger-tint)', border: '1px solid var(--hg-danger-tint-line)' }}>
                    <label htmlFor={`escalate-reason-${booking.id}`} className="form-label small fw-bold text-danger mb-1">
                      Escalation reason (required. Sent to dispute resolution and the audit log)
                    </label>
                    <textarea
                      id={`escalate-reason-${booking.id}`}
                      className="form-control form-control-sm"
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                     
                    />
                    <div className="d-flex gap-2 justify-content-end mt-2">
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cancelEscalate}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleEscalate(booking)}
                        disabled={busyId === booking.id}
                      >
                        Confirm escalation
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}