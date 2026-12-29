import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../common/Icon'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService'

const PAGE_SIZE = 20

const FILTERS = [
  { key: 'ALL', label: 'All', icon: 'inbox' },
  { key: 'UNREAD', label: 'Unread', icon: 'bell' },
  { key: 'BOOKING', label: 'Bookings', icon: 'calendar-check' },
  { key: 'OTHER', label: 'Other', icon: 'grid' },
]

function relativeTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const diff = Math.max(0, Date.now() - date.getTime())
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function typeMeta(type) {
  const value = String(type || '').toUpperCase()
  if (value.includes('BOOKING')) return { icon: 'calendar-check', label: 'Booking' }
  if (value.includes('PAYMENT') || value.includes('WALLET')) return { icon: 'wallet2', label: 'Payment' }
  if (value.includes('VERIFY') || value.includes('OTP') || value.includes('AUTH')) return { icon: 'shield-check', label: 'Account' }
  if (value.includes('MESSAGE') || value.includes('CHAT')) return { icon: 'chat-dots', label: 'Message' }
  return { icon: 'bell', label: 'Update' }
}

function payloadEntries(payload) {
  if (!payload) return []
  let parsed = payload
  if (typeof payload === 'string') {
    try {
      parsed = JSON.parse(payload)
    } catch {
      return [['detail', payload]]
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return []
  return Object.entries(parsed)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .slice(0, 6)
}

/**
 * Navy-and-white notification centre wired to /api/v1/notifications.
 * Works for both customer and provider portals (the backend scopes to the
 * authenticated user). Mobile-first: one column, scrollable filter pills,
 * 44px touch targets, reduced-motion friendly.
 *
 * @param {object} props
 * @param {string} [props.kicker] Small label above the heading.
 * @param {string} [props.title] Heading text.
 * @param {string} [props.subtitle] Supporting sentence.
 */
export default function NotificationCenter({
  kicker = 'Your updates',
  title = 'Notifications',
  subtitle = 'Booking activity, account alerts, and important messages in one place.',
}) {
  const [items, setItems] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [filter, setFilter] = useState('ALL')
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [markingAll, setMarkingAll] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [expandedId, setExpandedId] = useState(null)
  const [toast, setToast] = useState('')

  const load = useCallback(
    async ({ nextPage = 0, append = false, quiet = false } = {}) => {
      if (!quiet) setStatus(append ? 'loadingMore' : 'loading')
      setError(null)
      try {
        const result = await fetchNotifications({ page: nextPage, size: PAGE_SIZE })
        const incoming = Array.isArray(result.items) ? result.items : []
        setItems((current) => {
          if (!append) return incoming
          const seen = new Set(current.map((item) => item.id))
          return [...current, ...incoming.filter((item) => !seen.has(item.id))]
        })
        setUnreadCount(Number(result.unreadCount ?? 0))
        setPage(Number(result.page ?? nextPage))
        setTotalPages(Number(result.totalPages ?? 0))
        setStatus('ready')
      } catch (cause) {
        if (!append) setStatus('error')
        setError(cause)
      } finally {
        setRefreshing(false)
      }
    },
    [],
  )

  useEffect(() => {
    load({ nextPage: 0 })
  }, [load])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const visible = useMemo(() => {
    if (filter === 'UNREAD') return items.filter((item) => !item.read)
    if (filter === 'BOOKING') {
      return items.filter((item) => String(item.type || '').toUpperCase().includes('BOOKING'))
    }
    if (filter === 'OTHER') {
      return items.filter((item) => !String(item.type || '').toUpperCase().includes('BOOKING'))
    }
    return items
  }, [items, filter])

  async function refresh() {
    setRefreshing(true)
    await load({ nextPage: 0, quiet: true })
  }

  async function markRead(item) {
    if (item.read || busyId === item.id) return
    setBusyId(item.id)
    try {
      const updated = await markNotificationRead(item.id)
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, ...(updated || {}), read: true } : entry,
        ),
      )
      setUnreadCount((current) => Math.max(0, current - 1))
    } catch (cause) {
      setError(cause)
      setToast('Could not mark that as read. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  async function markAllRead() {
    if (markingAll || unreadCount === 0) return
    setMarkingAll(true)
    try {
      await markAllNotificationsRead()
      setItems((current) => current.map((item) => ({ ...item, read: true })))
      setUnreadCount(0)
      setToast('All notifications marked as read.')
    } catch (cause) {
      setError(cause)
      setToast('Could not update everything. Try again.')
    } finally {
      setMarkingAll(false)
    }
  }

  return (
    <div className="hg-ntf-root">
      <section className="hg-ntf-hero" aria-labelledby="notification-centre-heading">
        <div className="hg-ntf-hero-glow" aria-hidden="true" />
        <div className="position-relative d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3">
          <div>
            <p className="hg-ntf-kicker mb-2">{kicker}</p>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <h1 id="notification-centre-heading" className="hg-ntf-title mb-0">
                {title}
              </h1>
              <span className="hg-ntf-count" aria-label={`${unreadCount} unread notifications`}>
                <span className="hg-ntf-dot" aria-hidden="true" />
                {unreadCount} unread
              </span>
            </div>
            <p className="hg-ntf-subtitle mt-2 mb-0">{subtitle}</p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="hg-ntf-btn hg-ntf-btn-ghost"
              onClick={refresh}
              disabled={refreshing || status === 'loading'}
            >
              <Icon name={`arrow-clockwise${refreshing ? ' hg-ntf-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              className="hg-ntf-btn hg-ntf-btn-primary"
              onClick={markAllRead}
              disabled={markingAll || unreadCount === 0}
            >
              <Icon name="check2-all" /> {markingAll ? 'Updating…' : 'Mark all read'}
            </button>
          </div>
        </div>
      </section>

      <div className="hg-ntf-filters" role="tablist" aria-label="Filter notifications">
        {FILTERS.map((option) => (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={filter === option.key}
            className={`hg-ntf-pill ${filter === option.key ? 'is-active' : ''}`}
            onClick={() => setFilter(option.key)}
          >
            <Icon name={option.icon} /> {option.label}
            {option.key === 'UNREAD' && unreadCount > 0 && (
              <span className="hg-ntf-pill-count">{unreadCount}</span>
            )}
          </button>
        ))}
      </div>

      {toast && (
        <div className="hg-ntf-toast" role="status" aria-live="polite">
          <Icon name="check-circle" /> {toast}
        </div>
      )}

      {status === 'loading' && (
        <div className="hg-ntf-panel p-4 text-center" role="status" aria-busy="true">
          <span className="hg-ntf-spinner" aria-hidden="true" />
          <p className="mt-3 mb-0">Loading your updates…</p>
        </div>
      )}

      {status === 'error' && items.length === 0 && (
        <div className="hg-ntf-panel p-4 text-center" role="alert">
          <span className="hg-ntf-empty-icon" aria-hidden="true"><Icon name="exclamation-triangle" /></span>
          <h2 className="h5 mt-3 mb-1">We couldn’t load notifications</h2>
          <p className="small mb-3">{error?.message || 'Check your connection and try again.'}</p>
          <button type="button" className="hg-ntf-btn hg-ntf-btn-primary" onClick={refresh}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && visible.length === 0 && (
        <div className="hg-ntf-panel p-4 text-center">
          <span className="hg-ntf-empty-icon" aria-hidden="true">
            <Icon name={filter === 'UNREAD' ? 'check2-circle' : 'bell'} />
          </span>
          <h2 className="h5 mt-3 mb-1">
            {filter === 'UNREAD' ? 'You’re all caught up' : 'Nothing here yet'}
          </h2>
          <p className="small mb-0">
            {filter === 'UNREAD'
              ? 'No unread updates right now. New booking activity will appear here.'
              : 'When something needs your attention, it will show up in this list.'}
          </p>
        </div>
      )}

      {visible.length > 0 && (
        <ul className="hg-ntf-list list-unstyled mb-0">
          {visible.map((item, index) => {
            const meta = typeMeta(item.type)
            const details = payloadEntries(item.payload)
            const isExpanded = expandedId === item.id
            return (
              <li
                key={item.id}
                className={`hg-ntf-card ${item.read ? 'is-read' : 'is-unread'} hg-ntf-enter`}
                style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
              >
                <div className="d-flex gap-3 align-items-start">
                  <span className="hg-ntf-icon" aria-hidden="true">
                    <Icon name={meta.icon} />
                  </span>
                  <div className="flex-grow-1 min-w-0">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                      <span className="hg-ntf-tag">{meta.label}</span>
                      <span className="hg-ntf-time">{relativeTime(item.createdAt)}</span>
                      {!item.read && <span className="hg-ntf-new" aria-label="Unread" />}
                    </div>
                    <h2 className="hg-ntf-card-title mb-1">{item.title}</h2>
                    <p className="hg-ntf-card-message mb-2">{item.message}</p>
                    {details.length > 0 && (
                      <button
                        type="button"
                        className="hg-ntf-link"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      >
                        {isExpanded ? 'Hide details' : 'View details'}
                        <Icon name={isExpanded ? 'chevron-up' : 'chevron-down'} />
                      </button>
                    )}
                    {isExpanded && details.length > 0 && (
                      <div className="hg-ntf-details mt-2">
                        {details.map(([key, value]) => (
                          <div key={key} className="hg-ntf-detail-row">
                            <span>{key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()}</span>
                            <strong>{String(value)}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {!item.read && (
                    <button
                      type="button"
                      className="hg-ntf-read-btn"
                      onClick={() => markRead(item)}
                      disabled={busyId === item.id}
                      aria-label={`Mark ${item.title} as read`}
                      title="Mark as read"
                    >
                      <Icon name={busyId === item.id ? 'ellipsis' : 'check2'} />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {status === 'loadingMore' && (
        <p className="text-center mt-3" role="status">
          <span className="hg-ntf-spinner hg-ntf-spinner-sm" aria-hidden="true" /> Loading more…
        </p>
      )}
      {status === 'ready' && page + 1 < totalPages && (
        <div className="text-center mt-4">
          <button
            type="button"
            className="hg-ntf-btn hg-ntf-btn-ghost"
            onClick={() => load({ nextPage: page + 1, append: true })}
          >
            Load more
          </button>
        </div>
      )}
    </div>
  )
}
