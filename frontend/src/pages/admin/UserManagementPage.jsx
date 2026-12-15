/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Customer directory — search, filter, suspend and reactivate
 * accounts. Suspensions require a reason and every status change is written
 * to the audit trail.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import { fetchCustomers, setCustomerStatus } from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

const STATUS_TABS = ['ALL', 'ACTIVE', 'SUSPENDED'];
const STATUS_TONE = { ACTIVE: 'success', SUSPENDED: 'danger' };

export default function UserManagementPage() {
  usePageMeta({ title: 'Customer Management: Administration' });

  const { user } = useAdminAuth();
  const actor = user?.email || 'unknown';

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [actingId, setActingId] = useState(null);   // customer with in-flight request
  const [confirming, setConfirming] = useState(null); // customer being suspended
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCustomers(await fetchCustomers('ALL'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      if (status !== 'ALL' && c.status !== status) return false;
      if (!q) return true;
      return [c.name, c.email, c.id, c.location].some((v) => v.toLowerCase().includes(q));
    });
  }, [customers, status, query]);

  const startSuspend = (customer) => {
    setConfirming(customer);
    setReason('');
    setError('');
  };

  const cancelSuspend = () => {
    setConfirming(null);
    setReason('');
    setError('');
  };

  const handleSuspend = async () => {
    if (!reason.trim()) {
      setError('A suspension reason is required.');
      return;
    }
    setActingId(confirming.id);
    setError('');
    setNotice('');
    try {
      const updated = await setCustomerStatus(confirming.id, 'SUSPENDED', reason, actor);
      setNotice(`${updated.name} suspended. Reason recorded in the audit log.`);
      setConfirming(null);
      setReason('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReactivate = async (customer) => {
    setActingId(customer.id);
    setError('');
    setNotice('');
    try {
      const updated = await setCustomerStatus(customer.id, 'ACTIVE', '', actor);
      setNotice(`${updated.name} reactivated. Audit log updated.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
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
            {STATUS_TABS.map((tab) => (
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
              placeholder="Search name, email, ID…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search customers"
            />
          </div>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading customers…
          </p>
        )}

        {!loading && rows.length === 0 && (
          <p className="text-secondary text-center py-4 mb-0">No customers match your filters.</p>
        )}

        {!loading && rows.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {rows.map((customer) => (
              <li key={customer.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div className="d-flex gap-3">
                    <span className="hg-admin-avatar">
                      {customer.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
                    </span>
                    <div>
                      <p className="fw-bold text-hg-navy mb-1">
                        {customer.name}{' '}
                        <span className={`hg-admin-status is-${STATUS_TONE[customer.status]}`}>
                          {customer.status}
                        </span>
                      </p>
                      <p className="small text-secondary mb-1">
                        <Icon name="envelope" className="me-1" />
                        {customer.email}
                      </p>
                      <p className="small text-secondary mb-1">
                        <Icon name="geo-alt" className="me-1" />
                        {customer.location}
                      </p>
                      <p className="small text-secondary mb-0">
                        <Icon name="calendar3" className="me-1" />
                        Joined {customer.joinedAt} · <code>{customer.id}</code>
                      </p>
                    </div>
                  </div>
                  <div className="text-end">
                    <p className="small text-secondary mb-1">
                      <strong className="text-hg-navy">{customer.bookings}</strong> bookings
                    </p>
                    <p className="small text-secondary mb-2">
                      <strong className="text-hg-navy">GH₵ {customer.totalSpent.toFixed(2)}</strong> spent
                    </p>
                    {customer.status === 'ACTIVE' ? (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-outline"
                        onClick={() => startSuspend(customer)}
                        disabled={actingId === customer.id}
                      >
                        <Icon name="person-x" className="me-1" />
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-primary"
                        onClick={() => handleReactivate(customer)}
                        disabled={actingId === customer.id}
                      >
                        <Icon name="person-check" className="me-1" />
                        Reactivate
                      </button>
                    )}
                  </div>
                </div>

                {customer.note && (
                  <p className="small mb-0 mt-2" style={{ color: 'var(--hg-danger)' }}>
                    <Icon name="sticky" className="me-1" />
                    {customer.note}
                  </p>
                )}

                {confirming && confirming.id === customer.id && (
                  <div className="mt-3 p-3 rounded-3" style={{ backgroundColor: 'var(--hg-danger-tint)', border: '1px solid var(--hg-danger-tint-line)' }}>
                    <label htmlFor={`suspend-reason-${customer.id}`} className="form-label small fw-bold text-danger mb-1">
                      Suspension reason (required. Recorded on the account and in the audit log)
                    </label>
                    <textarea
                      id={`suspend-reason-${customer.id}`}
                      className="form-control form-control-sm"
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                     
                    />
                    <div className="d-flex gap-2 justify-content-end mt-2">
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cancelSuspend}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={handleSuspend}
                        disabled={actingId === customer.id}
                      >
                        Confirm suspension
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