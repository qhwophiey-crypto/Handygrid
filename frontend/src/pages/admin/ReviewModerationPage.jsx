/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Reviews & ratings moderation — inspect customer reviews, hide
 * abusive or off-topic content with a required reason (audited), and restore
 * hidden reviews. Empty until the reviews API is connected.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import {
  fetchReviews,
  setReviewStatus,
  REVIEW_STATUSES,
} from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

const STATUS_TONE = { PUBLISHED: 'success', FLAGGED: 'warning', HIDDEN: 'danger' };

export default function ReviewModerationPage() {
  usePageMeta({ title: 'Reviews & Ratings: Administration' });

  const { user } = useAdminAuth();
  const actor = user?.email || 'unknown';

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [actingId, setActingId] = useState(null);
  const [hidingId, setHidingId] = useState(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReviews(await fetchReviews('ALL'));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((rv) => {
      if (status !== 'ALL' && rv.status !== status) return false;
      if (!q) return true;
      return [rv.id, rv.author, rv.provider, rv.body, rv.category]
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [reviews, status, query]);

  const startHide = (review) => {
    setHidingId(review.id);
    setReason('');
    setError('');
  };

  const cancelHide = () => {
    setHidingId(null);
    setReason('');
    setError('');
  };

  const handleHide = async (review) => {
    if (!reason.trim()) {
      setError('A reason is required to hide a review. It becomes the audit record.');
      return;
    }
    setActingId(review.id);
    setError('');
    setNotice('');
    try {
      await setReviewStatus(review.id, 'HIDDEN', reason, actor);
      setNotice(`Review ${review.id} hidden. Reason recorded in the audit log.`);
      setHidingId(null);
      setReason('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const handleRestore = async (review) => {
    setActingId(review.id);
    setError('');
    setNotice('');
    try {
      await setReviewStatus(review.id, 'PUBLISHED', '', actor);
      setNotice(`Review ${review.id} restored to public.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingId(null);
    }
  };

  const renderStars = (rating) => '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));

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
            {REVIEW_STATUSES.map((tab) => (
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
              placeholder="Search reviewer, provider, text…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search reviews"
            />
          </div>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading reviews…
          </p>
        )}

        {!loading && rows.length === 0 && (
          <p className="text-secondary text-center py-4 mb-0">No reviews match your filters.</p>
        )}

        {!loading && rows.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {rows.map((review) => (
              <li key={review.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div>
                    <p className="fw-bold text-hg-navy mb-1">
                      <span style={{ color: 'var(--hg-warning)' }}>{renderStars(review.rating)}</span>{' '}
                      <span className={`hg-admin-status is-${STATUS_TONE[review.status]}`}>
                        {review.status}
                      </span>
                    </p>
                    <p className="small text-secondary mb-1">
                      <Icon name="person" className="me-1" />
                      {review.author} on {review.provider} · {review.category}
                    </p>
                    <p className="mb-1" style={{ fontSize: '0.88rem', color: 'var(--hg-fg-muted)' }}>
                      &ldquo;{review.body}&rdquo;
                    </p>
                    <p className="small text-secondary mb-0">
                      <Icon name="calendar3" className="me-1" />
                      {review.postedAt} · <code>{review.id}</code>
                      {review.flags > 0 && (
                        <span className="text-danger ms-2">
                          <Icon name="flag" className="me-1" />
                          {review.flags} flag{review.flags > 1 ? 's' : ''}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="d-flex flex-column gap-2 align-items-end">
                    {review.status !== 'HIDDEN' ? (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-outline"
                        onClick={() => (hidingId === review.id ? cancelHide() : startHide(review))}
                        disabled={actingId === review.id}
                      >
                        <Icon name="eye-slash" className="me-1" />
                        Hide
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm hg-btn-primary"
                        onClick={() => handleRestore(review)}
                        disabled={actingId === review.id}
                      >
                        <Icon name="eye" className="me-1" />
                        Restore
                      </button>
                    )}
                  </div>
                </div>

                {review.note && (
                  <p className="small mb-0 mt-2" style={{ color: 'var(--hg-danger)' }}>
                    <Icon name="sticky" className="me-1" />
                    {review.note}
                  </p>
                )}

                {hidingId === review.id && (
                  <div className="mt-3 p-3 rounded-3" style={{ backgroundColor: 'var(--hg-danger-tint)', border: '1px solid var(--hg-danger-tint-line)' }}>
                    <label htmlFor={`hide-reason-${review.id}`} className="form-label small fw-bold text-danger mb-1">
                      Reason for hiding (required. Shown to the author and the audit log)
                    </label>
                    <textarea
                      id={`hide-reason-${review.id}`}
                      className="form-control form-control-sm"
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                     
                    />
                    <div className="d-flex gap-2 justify-content-end mt-2">
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cancelHide}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleHide(review)}
                        disabled={actingId === review.id}
                      >
                        Confirm hide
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