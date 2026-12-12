/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Verification queue — inspect provider applications and their
 * submitted documents, then approve or reject. Spec rules enforced in the
 * service layer: no approval without documents, no rejection without a reason.
 */
import { useCallback, useEffect, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { fetchVerificationQueue, decideVerification } from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

const STATUS_TONE = { PENDING: 'warning', VERIFIED: 'success', REJECTED: 'danger' };

export default function VerificationQueuePage() {
  usePageMeta({ title: 'Verification Queue — Administration' });

  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rejectingId, setRejectingId] = useState(null); // provider being rejected
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState(null);           // provider with in-flight request

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setQueue(await fetchVerificationQueue());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (provider) => {
    setBusyId(provider.id);
    setNotice('');
    setError('');
    try {
      await decideVerification(provider.id, 'APPROVED');
      setNotice(`${provider.name} approved — now VERIFIED.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (provider) => {
    if (!rejectReason.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    setBusyId(provider.id);
    setNotice('');
    setError('');
    try {
      await decideVerification(provider.id, 'REJECTED', rejectReason);
      setNotice(`${provider.name} rejected — provider notified with your reason.`);
      setRejectingId(null);
      setRejectReason('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const cancelReject = () => {
    setRejectingId(null);
    setRejectReason('');
    setError('');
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
        <div className="d-flex justify-content-end mb-3">
          <button type="button" className="btn btn-sm hg-btn-outline" onClick={load} disabled={loading}>
            <Icon name="arrow-clockwise" className="me-1" />
            Refresh
          </button>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading queue…
          </p>
        )}

        {!loading && queue.length === 0 && (
          <div className="text-center py-4">
            <span className="hg-admin-stat-icon is-success mx-auto mb-3">
              <Icon name="shield-check" />
            </span>
            <h3 className="h6 fw-bold text-hg-navy mb-1">Queue is clear</h3>
            <p className="text-secondary small mb-0">No provider applications are awaiting review.</p>
          </div>
        )}

        {!loading && queue.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {queue.map((provider) => (
              <li key={provider.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
                  <div className="d-flex gap-3">
                    <span className="hg-admin-avatar">{provider.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
                    <div>
                      <p className="fw-bold text-hg-navy mb-1">{provider.name}</p>
                      <p className="small text-secondary mb-1">
                        <Icon name="briefcase" className="me-1" />
                        {provider.category} · {provider.location}
                      </p>
                      <p className="small text-secondary mb-1">
                        <Icon name="envelope" className="me-1" />
                        {provider.email} · {provider.phone}
                      </p>
                      <p className="small text-secondary mb-0">
                        <Icon name="calendar3" className="me-1" />
                        Registered {provider.registeredAt} · {provider.id}
                      </p>
                    </div>
                  </div>

                  <div className="text-end">
                    <span className={`hg-admin-status is-${STATUS_TONE[provider.status] || 'brand'}`}>
                      {provider.status}
                    </span>
                    <div className="d-flex flex-wrap gap-2 justify-content-end mt-2">
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-primary"
                        onClick={() => handleApprove(provider)}
                        disabled={busyId === provider.id}
                      >
                        <Icon name="check-lg" className="me-1" />
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-outline"
                        onClick={() => (rejectingId === provider.id ? cancelReject() : setRejectingId(provider.id))}
                        disabled={busyId === provider.id}
                      >
                        <Icon name="x-lg" className="me-1" />
                        Reject
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <p className="hg-admin-eyebrow mb-2">Submitted documents</p>
                  <div className="d-flex flex-wrap gap-2">
                    {provider.documents.length === 0 && (
                      <span className="small text-danger">
                        <Icon name="exclamation-triangle" className="me-1" />
                        No documents submitted — approval blocked
                      </span>
                    )}
                    {provider.documents.map((doc) => (
                      <span key={doc} className="hg-admin-doc-chip">
                        <Icon name="file-earmark-text" className="me-1" />
                        {doc}
                      </span>
                    ))}
                  </div>
                </div>

                {rejectingId === provider.id && (
                  <div className="mt-3 p-3 rounded-3" style={{ backgroundColor: 'var(--hg-danger-tint)', border: '1px solid var(--hg-danger-tint-line)' }}>
                    <label htmlFor={`reject-reason-${provider.id}`} className="form-label small fw-bold text-danger mb-1">
                      Rejection reason (required — sent to the provider)
                    </label>
                    <textarea
                      id={`reject-reason-${provider.id}`}
                      className="form-control form-control-sm"
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                     
                    />
                    <div className="d-flex gap-2 justify-content-end mt-2">
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cancelReject}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleReject(provider)}
                        disabled={busyId === provider.id}
                      >
                        Confirm rejection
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