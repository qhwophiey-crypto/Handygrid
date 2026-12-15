/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Dispute resolution centre — directory of marketplace disputes with
 * evidence summary, status filter, and audited decision actions (resolve /
 * dismiss / reopen). Every decision requires a written note. Empty until the
 * disputes API is connected.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import {
  fetchDisputes,
  decideDispute,
  reopenDispute,
  DISPUTE_STATUSES,
} from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

const STATUS_TONE = { OPEN: 'danger', UNDER_REVIEW: 'warning', RESOLVED: 'success', DISMISSED: 'brand' };

export default function DisputeResolutionPage() {
  usePageMeta({ title: 'Dispute Resolution: Administration' });

  const { user } = useAdminAuth();
  const actor = user?.email || 'unknown';

  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [actingId, setActingId] = useState(null);   // dispute with in-flight request
  const [deciding, setDeciding] = useState(null);   // dispute being decided
  const [outcome, setOutcome] = useState('RESOLVED');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setDisputes(await fetchDisputes('ALL'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return disputes.filter((d) => {
      if (status !== 'ALL' && d.status !== status) return false;
      if (!q) return true;
      return [d.id, d.bookingId, d.customer, d.provider, d.reason]
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [disputes, status, query]);

  const startDecision = (dispute) => {
    setDeciding(dispute.id);
    setOutcome('RESOLVED');
    setNote('');
    setError('');
  };

  const cancelDecision = () => {
    setDeciding(null);
    setNote('');
    setError('');
  };

  const handleDecide = async (dispute) => {
    if (!note.trim()) {
      setError('A decision note is required. It becomes the audit record.');
      return;
    }
    setActingId(dispute.id);
    setError('');
    setNotice('');
    try {
      await decideDispute(dispute.id, outcome, note, actor);
      setNotice(`${dispute.id} ${outcome === 'RESOLVED' ? 'resolved' : 'dismissed'}. Note recorded in the audit log.`);
      setDeciding(null);
      setNote('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleReopen = async (dispute) => {
    setActingId(dispute.id);
    setError('');
    setNotice('');
    try {
      await reopenDispute(dispute.id, actor);
      setNotice(`${dispute.id} reopened for review.`);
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
            {DISPUTE_STATUSES.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={status === tab}
                className={`hg-admin-tab${status === tab ? ' is-active' : ''}`}
                onClick={() => setStatus(tab)}
              >
                {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase().replace('_', ' ')}
              </button>
            ))}
          </div>
          <div className="hg-admin-search">
            <Icon name="search" />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search dispute, booking, parties…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search disputes"
            />
          </div>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading disputes…
          </p>
        )}

        {!loading && rows.length === 0 && (
          <p className="text-secondary text-center py-4 mb-0">No disputes match your filters.</p>
        )}

        {!loading && rows.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {rows.map((dispute) => (
              <li key={dispute.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div>
                    <p className="fw-bold text-hg-navy mb-1">
                      <code>{dispute.id}</code>{' '}
                      <span className={`hg-admin-status is-${STATUS_TONE[dispute.status]}`}>
                        {dispute.status.replace('_', ' ')}
                      </span>{' '}
                      <span className="small text-secondary">
                        <Icon name="severity-high" className="me-1" />
                        {dispute.severity}
                      </span>
                    </p>
                    <p className="small text-secondary mb-1">
                      <Icon name="calendar-check" className="me-1" />
                      {dispute.bookingId} · {dispute.customer} <Icon name="arrow-right" className="mx-1" /> {dispute.provider}
                    </p>
                    <p className="small text-secondary mb-1">
                      <Icon name="chat-left-text" className="me-1" />
                      {dispute.reason}
                    </p>
                    <p className="small text-secondary mb-0">
                      <Icon name="clock-history" className="me-1" />
                      Opened {dispute.openedAt} · evidence: {dispute.evidence.join(', ')}
                    </p>
                  </div>
                  <div className="d-flex flex-column gap-2 align-items-end">
                    {['OPEN', 'UNDER_REVIEW'].includes(dispute.status) ? (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-primary"
                        onClick={() => (deciding === dispute.id ? cancelDecision() : startDecision(dispute))}
                        disabled={actingId === dispute.id}
                      >
                        <Icon name="gavel" className="me-1" />
                        Decide
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-outline"
                        onClick={() => handleReopen(dispute)}
                        disabled={actingId === dispute.id}
                      >
                        <Icon name="arrow-counterclockwise" className="me-1" />
                        Reopen
                      </button>
                    )}
                  </div>
                </div>

                {dispute.note && (
                  <p className="small mb-0 mt-2" style={{ color: 'var(--hg-fg-muted)' }}>
                    <Icon name="journal-text" className="me-1" />
                    {dispute.note}
                  </p>
                )}

                {deciding === dispute.id && (
                  <div className="mt-3 p-3 rounded-3" style={{ backgroundColor: 'var(--hg-danger-tint)', border: '1px solid var(--hg-danger-tint-line)' }}>
                    <p className="small fw-bold text-danger mb-2">Decision</p>
                    <div className="d-flex gap-3 mb-2">
                      <div className="form-check">
                        <input
                          className="form-check-input"
                          type="radio"
                          name={`outcome-${dispute.id}`}
                          id={`outcome-resolve-${dispute.id}`}
                          checked={outcome === 'RESOLVED'}
                          onChange={() => setOutcome('RESOLVED')}
                        />
                        <label className="form-check-label small" htmlFor={`outcome-resolve-${dispute.id}`}>
                          Resolve (uphold complaint)
                        </label>
                      </div>
                      <div className="form-check">
                        <input
                          className="form-check-input"
                          type="radio"
                          name={`outcome-${dispute.id}`}
                          id={`outcome-dismiss-${dispute.id}`}
                          checked={outcome === 'DISMISSED'}
                          onChange={() => setOutcome('DISMISSED')}
                        />
                        <label className="form-check-label small" htmlFor={`outcome-dismiss-${dispute.id}`}>
                          Dismiss (no case)
                        </label>
                      </div>
                    </div>
                    <label htmlFor={`decision-note-${dispute.id}`} className="form-label small fw-bold text-danger mb-1">
                      Decision note (required. Becomes the audit record)
                    </label>
                    <textarea
                      id={`decision-note-${dispute.id}`}
                      className="form-control form-control-sm"
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                     
                    />
                    <div className="d-flex gap-2 justify-content-end mt-2">
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cancelDecision}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDecide(dispute)}
                        disabled={actingId === dispute.id}
                      >
                        Record decision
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