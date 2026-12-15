/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Provider directory — search, filter and inspect every provider.
 * Phone numbers and locations are concealed by default; revealing them is
 * audited, per the spec's permission-controlled access rule (one admin role
 * holds every privilege).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import {
  fetchProviders,
  recordAuditEvent,
  fetchAuditLog,
  maskPhone,
  maskLocation,
} from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

const STATUS_TABS = ['ALL', 'PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'];
const STATUS_TONE = { PENDING: 'warning', VERIFIED: 'success', REJECTED: 'danger', SUSPENDED: 'brand' };

export default function ProviderDirectoryPage() {
  usePageMeta({ title: 'Provider Directory: Administration' });

  const { user } = useAdminAuth();
  const actor = user?.email || 'unknown';

  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [revealed, setRevealed] = useState(() => new Set()); // `${id}:phone` | `${id}:location`
  const [audit, setAudit] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setProviders(await fetchProviders('ALL'));
      setAudit(await fetchAuditLog());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers.filter((p) => {
      if (status !== 'ALL' && p.status !== status) return false;
      if (!q) return true;
      return [p.name, p.category, p.id, p.location].some((v) => v.toLowerCase().includes(q));
    });
  }, [providers, status, query]);

  const handleReveal = (provider, field) => {
    const key = `${provider.id}:${field}`;
    const label = field === 'phone' ? 'phone number' : 'location';
    setNotice('');

    recordAuditEvent(actor, 'REVEAL', `${label} of ${provider.id} (${provider.name})`);
    setRevealed((prev) => new Set(prev).add(key));
    setNotice(`Revealed ${provider.name}'s ${label}. Recorded in the audit log.`);
    fetchAuditLog().then(setAudit);
  };

  const isRevealed = (provider, field) => revealed.has(`${provider.id}:${field}`);

  return (
    <div>
      {error && (
        <div className="alert alert-danger d-flex align-items-start gap-2" role="alert">
          <Icon name="exclamation-triangle" className="mt-1" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-info d-flex align-items-start gap-2" role="status">
          <Icon name="info-circle" className="mt-1" />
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
              placeholder="Search name, category, ID…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search providers"
            />
          </div>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading providers…
          </p>
        )}

        {!loading && rows.length === 0 && (
          <p className="text-secondary text-center py-4 mb-0">No providers match your filters.</p>
        )}

        {!loading && rows.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {rows.map((provider) => (
              <li key={provider.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div className="d-flex gap-3">
                    <span className="hg-admin-avatar">
                      {provider.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
                    </span>
                    <div>
                      <p className="fw-bold text-hg-navy mb-1">
                        {provider.name}{' '}
                        <span className={`hg-admin-status is-${STATUS_TONE[provider.status] || 'brand'}`}>
                          {provider.status}
                        </span>
                      </p>
                      <p className="small text-secondary mb-1">
                        <Icon name="briefcase" className="me-1" />
                        {provider.category} · {provider.completedJobs} jobs ·{' '}
                        {provider.rating > 0 ? `★ ${provider.rating.toFixed(1)}` : 'no rating yet'}
                      </p>
                      <p className="small text-secondary mb-1">
                        <Icon name="envelope" className="me-1" />
                        {provider.email}
                      </p>
                      <p className="small text-secondary mb-1">
                        <Icon name="telephone" className="me-1" />
                        {isRevealed(provider, 'phone') ? provider.phone : maskPhone(provider.phone)}{' '}
                        {!isRevealed(provider, 'phone') && (
                          <button type="button" className="btn btn-link p-0 ms-1 hg-admin-reveal" onClick={() => handleReveal(provider, 'phone')}>
                            Reveal
                          </button>
                        )}
                      </p>
                      <p className="small text-secondary mb-0">
                        <Icon name="geo-alt" className="me-1" />
                        {isRevealed(provider, 'location') ? provider.location : maskLocation(provider.location)}{' '}
                        {!isRevealed(provider, 'location') && (
                          <button type="button" className="btn btn-link p-0 ms-1 hg-admin-reveal" onClick={() => handleReveal(provider, 'location')}>
                            Reveal
                          </button>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-end small text-secondary">
                    <Icon name="calendar3" className="me-1" />
                    {provider.registeredAt}
                    <br />
                    <code>{provider.id}</code>
                  </div>
                </div>
                {provider.note && (
                  <p className="small mb-0 mt-2" style={{ color: 'var(--hg-warning)' }}>
                    <Icon name="sticky" className="me-1" />
                    {provider.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="hg-admin-panel mt-4">
        <p className="hg-admin-eyebrow mb-2">Access log (read-only)</p>
        {audit.length === 0 && (
          <p className="small text-secondary mb-0">No sensitive-data access recorded this session.</p>
        )}
        {audit.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-2">
            {audit.slice(0, 8).map((entry) => (
              <li key={entry.id} className="small d-flex flex-wrap gap-2 align-items-center">
                <span className={`hg-admin-status is-${entry.action === 'REVEAL_DENIED' ? 'danger' : 'warning'}`}>
                  {entry.action}
                </span>
                <span className="text-secondary">
                  {new Date(entry.at).toLocaleTimeString()} · {entry.actor} · {entry.detail}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}