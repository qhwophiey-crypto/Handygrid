/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Transactions & payment monitoring — directory of escrow money
 * states (collected/held/released/commission/refunded) with an authorized,
 * audited refund action. Empty until the payments API is connected.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import {
  fetchTransactions,
  refundTransaction,
  TRANSACTION_STATUSES,
} from '../../services/adminService.js';
import { formatCedis } from '../../utils/format.js';
import Icon from '../../components/common/Icon.jsx';

const STATUS_TONE = {
  HELD: 'warning', RELEASED: 'success', COMMISSION: 'brand',
  REFUNDED: 'danger', FAILED: 'danger',
};

export default function FinancialMonitorPage() {
  usePageMeta({ title: 'Transactions: Administration' });

  const { user } = useAdminAuth();
  const actor = user?.email || 'unknown';

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [refundingId, setRefundingId] = useState(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setTransactions(await fetchTransactions('ALL'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((t) => {
      if (status !== 'ALL' && t.status !== status) return false;
      if (!q) return true;
      return [t.id, t.bookingId, t.customer, t.provider]
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [transactions, status, query]);

  const startRefund = (tx) => {
    setRefundingId(tx.id);
    setReason('');
    setError('');
  };

  const cancelRefund = () => {
    setRefundingId(null);
    setReason('');
    setError('');
  };

  const handleRefund = async (tx) => {
    if (!reason.trim()) {
      setError('A refund reason is required.');
      return;
    }
    setBusyId(tx.id);
    setError('');
    setNotice('');
    try {
      await refundTransaction(tx.id, reason, actor);
      setNotice(`Refund issued for ${tx.id}. Recorded in the audit log.`);
      setRefundingId(null);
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
            {TRANSACTION_STATUSES.map((tab) => (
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
              placeholder="Search TXN, booking, parties…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search transactions"
            />
          </div>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading transactions…
          </p>
        )}

        {!loading && rows.length === 0 && (
          <p className="text-secondary text-center py-4 mb-0">No transactions match your filters.</p>
        )}

        {!loading && rows.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {rows.map((tx) => (
              <li key={tx.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div>
                    <p className="fw-bold text-hg-navy mb-1">
                      <code>{tx.id}</code>{' '}
                      <span className={`hg-admin-status is-${STATUS_TONE[tx.status]}`}>
                        {tx.status}
                      </span>
                    </p>
                    <p className="small text-secondary mb-1">
                      <Icon name="calendar-check" className="me-1" />
                      {tx.bookingId} · {tx.customer} <Icon name="arrow-right" className="mx-1" /> {tx.provider}
                    </p>
                    <p className="small text-secondary mb-0">
                      <Icon name="clock" className="me-1" />
                      {tx.processedAt}
                    </p>
                  </div>
                  <div className="text-end">
                    <p className="fw-bold text-hg-navy mb-1">{formatCedis(tx.amount)}</p>
                    <p className="small text-secondary mb-2">
                      fee {formatCedis(tx.commission)}
                    </p>
                    {['HELD', 'RELEASED'].includes(tx.status) && (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-outline"
                        onClick={() => (refundingId === tx.id ? cancelRefund() : startRefund(tx))}
                        disabled={busyId === tx.id}
                      >
                        <Icon name="arrow-counterclockwise" className="me-1" />
                        Refund
                      </button>
                    )}
                  </div>
                </div>

                {refundingId === tx.id && (
                  <div className="mt-3 p-3 rounded-3" style={{ backgroundColor: 'var(--hg-danger-tint)', border: '1px solid var(--hg-danger-tint-line)' }}>
                    <label htmlFor={`refund-reason-${tx.id}`} className="form-label small fw-bold text-danger mb-1">
                      Refund reason (required. Recorded in the audit log)
                    </label>
                    <textarea
                      id={`refund-reason-${tx.id}`}
                      className="form-control form-control-sm"
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                     
                    />
                    <div className="d-flex gap-2 justify-content-end mt-2">
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cancelRefund}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleRefund(tx)}
                        disabled={busyId === tx.id}
                      >
                        Confirm refund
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