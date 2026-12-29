import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../common/Icon'
import {
  fetchJourneySession,
  fetchLatestLocation,
  fetchLocationHistory,
  fetchMyBookings,
  postLocationUpdate,
  startJourney,
  stopJourney,
} from '../../services/trackingService'

const REFRESH_MS = 10000
const TRACKABLE = new Set(['CONFIRMED', 'IN_PROGRESS'])

function shortTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function ageLabel(value) {
  if (!value) return 'No updates yet'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'No updates yet'
  const secs = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (secs < 10) return 'Just now'
  if (secs < 60) return `${secs}s ago`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins} min ago`
  return shortTime(value)
}

function formatCoords(point) {
  if (!point) return 'Waiting for first GPS point'
  const lat = Number(point.latitude)
  const lng = Number(point.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return 'Waiting for first GPS point'
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

/** Normalise a coordinate pair into a 0-100% position inside the route canvas. */
function markerPosition(point, destination) {
  const lat = Number(point?.latitude)
  const lng = Number(point?.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { left: 22, top: 68 }
  const destLat = Number(destination?.serviceLatitude)
  const destLng = Number(destination?.serviceLongitude)
  if (!Number.isFinite(destLat) || !Number.isFinite(destLng)) {
    return { left: 22 + ((Math.abs(lng) * 7) % 45), top: 68 - ((Math.abs(lat) * 5) % 40) }
  }
  const latDelta = Math.max(Math.abs(destLat - lat), 0.0005)
  const lngDelta = Math.max(Math.abs(destLng - lng), 0.0005)
  const progress = Math.min(0.92, Math.max(0.08, 1 - Math.min(1, (latDelta + lngDelta) / 0.06)))
  return { left: 18 + progress * 62, top: 72 - progress * 44 }
}

/**
 * Shared customer/provider journey board (HG-67).
 * Navy-and-white with calm motion: pulsing live marker, animated route dash,
 * staggered trail entries, and a mobile-first single-column layout.
 *
 * @param {object} props
 * @param {'customer'|'provider'} props.mode
 */
export default function JourneyBoard({ mode = 'customer' }) {
  const isProvider = mode === 'provider'
  const [bookings, setBookings] = useState([])
  const [bookingStatus, setBookingStatus] = useState('loading')
  const [selectedId, setSelectedId] = useState(null)
  const [session, setSession] = useState(null)
  const [latest, setLatest] = useState(null)
  const [history, setHistory] = useState([])
  const [trackingStatus, setTrackingStatus] = useState('idle')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [busy, setBusy] = useState('')
  const [toast, setToast] = useState(null)
  const [latInput, setLatInput] = useState('')
  const [lngInput, setLngInput] = useState('')
  const [liveShare, setLiveShare] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState(null)
  const [updatePulse, setUpdatePulse] = useState(false)
  const [clock, setClock] = useState(() => Date.now())
  const watchIdRef = useRef(null)
  const lastPointKeyRef = useRef('')

  const activeBookings = useMemo(
    () => bookings.filter((booking) => TRACKABLE.has(String(booking.status || '').toUpperCase())),
    [bookings],
  )
  const selected = useMemo(
    () => activeBookings.find((booking) => booking.id === selectedId) || activeBookings[0] || null,
    [activeBookings, selectedId],
  )

  useEffect(() => {
    let alive = true
    const controller = new AbortController()
    fetchMyBookings({ signal: controller.signal })
      .then((list) => {
        if (!alive) return
        const rows = Array.isArray(list) ? list : []
        setBookings(rows)
        const first = rows.find((b) => TRACKABLE.has(String(b.status || '').toUpperCase()))
        if (first) setSelectedId(first.id)
        setBookingStatus('ready')
      })
      .catch((cause) => {
        if (!alive) return
        setBookingStatus('error')
        setToast({ variant: 'error', text: cause?.message || 'Could not load bookings.' })
      })
    return () => {
      alive = false
      controller.abort()
    }
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const loadJourney = useCallback(
    async ({ quiet = false } = {}) => {
      if (!selected?.id) {
        setSession(null)
        setLatest(null)
        setHistory([])
        setTrackingStatus('idle')
        return
      }
      if (!quiet) setTrackingStatus('loading')
      try {
        const [sessionResult, latestResult, historyResult] = await Promise.allSettled([
          fetchJourneySession(selected.id),
          fetchLatestLocation(selected.id),
          fetchLocationHistory(selected.id, { page: 0, size: 50 }),
        ])
        const sessionValue = sessionResult.status === 'fulfilled' ? sessionResult.value : null
        const latestValue = latestResult.status === 'fulfilled' ? latestResult.value : null
        const historyValue = historyResult.status === 'fulfilled' ? historyResult.value : null
        const nextSession = sessionValue && sessionValue.status === 'ACTIVE' ? sessionValue : null
        const nextHistory = Array.isArray(historyValue?.content) ? historyValue.content : []
        const pointKey = latestValue
          ? `${latestValue.id ?? ''}:${latestValue.recordedAt ?? ''}:${latestValue.latitude ?? ''}:${latestValue.longitude ?? ''}`
          : ''
        if (pointKey && pointKey !== lastPointKeyRef.current) {
          lastPointKeyRef.current = pointKey
          setUpdatePulse(true)
          window.setTimeout(() => setUpdatePulse(false), 1200)
        }
        setSession(nextSession)
        setLatest(latestValue)
        setHistory(nextHistory)
        setLastSyncedAt(Date.now())
        setTrackingStatus('ready')
      } catch {
        setTrackingStatus('error')
      }
    },
    [selected?.id],
  )

  useEffect(() => {
    lastPointKeyRef.current = ''
    setLatest(null)
    setHistory([])
    setSession(null)
    loadJourney()
  }, [loadJourney])

  useEffect(() => {
    if (!autoRefresh || !selected?.id) return undefined
    const timer = window.setInterval(() => loadJourney({ quiet: true }), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [autoRefresh, selected?.id, loadJourney])

  useEffect(() => {
    if (!selected?.id) return undefined
    const timer = window.setInterval(() => setClock(Date.now()), 10000)
    return () => window.clearInterval(timer)
  }, [selected?.id])

  const isLive = Boolean(session)

  const stopLiveShare = useCallback(() => {
    if (watchIdRef.current != null && navigator.geolocation?.clearWatch) {
      navigator.geolocation.clearWatch(watchIdRef.current)
    }
    watchIdRef.current = null
    setLiveShare(false)
  }, [])

  useEffect(() => {
    if (!isLive || !isProvider) stopLiveShare()
  }, [isLive, isProvider, stopLiveShare, selected?.id])

  useEffect(() => () => stopLiveShare(), [stopLiveShare])

  async function runAction(key, action, successText) {
    if (!selected?.id || busy) return
    setBusy(key)
    try {
      await action()
      setToast({ variant: 'success', text: successText })
      await loadJourney({ quiet: true })
    } catch (cause) {
      setToast({ variant: 'error', text: cause?.message || 'That action could not be completed.' })
    } finally {
      setBusy('')
    }
  }

  function sendMyLocation() {
    const lat = Number(latInput)
    const lng = Number(lngInput)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setToast({ variant: 'error', text: 'Enter a valid latitude (-90 to 90) and longitude (-180 to 180).' })
      return
    }
    return runAction(
      'manual',
      () => postLocationUpdate(selected.id, { latitude: lat, longitude: lng }),
      'Location point sent.',
    )
  }

  async function publishPosition(position, bookingId = selected?.id) {
    if (!bookingId) return
    const { latitude, longitude, accuracy, speed, heading } = position.coords
    await postLocationUpdate(bookingId, {
      latitude,
      longitude,
      accuracyMeters: Number.isFinite(accuracy) ? accuracy : null,
      speedMps: Number.isFinite(speed) && speed >= 0 ? speed : null,
      headingDegrees: Number.isFinite(heading) && heading >= 0 ? heading : null,
    })
    setLatInput(latitude.toFixed(6))
    setLngInput(longitude.toFixed(6))
    await loadJourney({ quiet: true })
  }

  function useDeviceLocation() {
    if (!navigator.geolocation) {
      setToast({ variant: 'error', text: 'Location services are not available in this browser.' })
      return
    }
    setBusy('device')
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          await publishPosition(position)
          setToast({ variant: 'success', text: 'Your live location was shared.' })
        } catch (cause) {
          setToast({ variant: 'error', text: cause?.message || 'Could not send your location.' })
        } finally {
          setBusy('')
        }
      },
      () => {
        setBusy('')
        setToast({ variant: 'error', text: 'Location permission was denied. You can enter coordinates manually.' })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    )
  }

  function toggleLiveShare() {
    if (!navigator.geolocation) {
      setToast({ variant: 'error', text: 'Location services are not available in this browser.' })
      return
    }
    if (watchIdRef.current != null) {
      stopLiveShare()
      setToast({ variant: 'success', text: 'Continuous location sharing paused.' })
      return
    }
    const bookingId = selected?.id
    if (!bookingId) return
    setBusy('watch')
    const id = navigator.geolocation.watchPosition(
      async (position) => {
        try {
          await publishPosition(position, bookingId)
          setLiveShare(true)
          setBusy('')
        } catch (cause) {
          setBusy('')
          setToast({ variant: 'error', text: cause?.message || 'Could not send live location.' })
        }
      },
      () => {
        setBusy('')
        stopLiveShare()
        setToast({ variant: 'error', text: 'Location permission was denied. You can enter coordinates manually.' })
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 },
    )
    watchIdRef.current = id
    setLiveShare(true)
    setBusy('')
    setToast({ variant: 'success', text: 'Continuous live sharing is on. New GPS points will be sent automatically.' })
  }

  const marker = markerPosition(latest, selected)
  const trail = useMemo(() => [...history].slice(0, 8), [history])
  const lastUpdateLabel = latest?.recordedAt || latest?.receivedAt
    ? `${ageLabel(latest.recordedAt || latest.receivedAt)}${clock ? '' : ''}`
    : 'No updates yet'
  const syncLabel = lastSyncedAt ? ageLabel(lastSyncedAt) : 'Not synced yet'

  return (
    <div className="hg-jr-root">
      <section className="hg-jr-hero" aria-labelledby="journey-heading">
        <div className="hg-jr-hero-glow" aria-hidden="true" />
        <div className="position-relative d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3">
          <div>
            <p className="hg-jr-kicker mb-2">
              {isProvider ? 'Provider console' : 'Customer dashboard'}
            </p>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <h1 id="journey-heading" className="hg-jr-title mb-0">
                {isProvider ? 'Journey tracking' : 'Live tracking'}
              </h1>
              <span className={`hg-jr-live ${isLive ? 'is-live' : ''}`}>
                <span className="hg-jr-live-dot" aria-hidden="true" />
                {isLive ? 'Sharing live' : 'Not sharing'}
              </span>
            </div>
            <p className="hg-jr-subtitle mt-2 mb-0">
              {isProvider
                ? 'Share your journey with the customer while the job is active. Sharing ends automatically when the booking is completed or cancelled.'
                : 'Follow your provider’s shared journey for this booking. Location is only visible while they actively share it.'}
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className={`hg-jr-switch ${autoRefresh ? 'is-on' : ''}`}
              aria-pressed={autoRefresh}
              onClick={() => setAutoRefresh((value) => !value)}
            >
              <Icon name={autoRefresh ? 'pause-fill' : 'play-fill'} />
              {autoRefresh ? 'Auto-refresh on' : 'Auto-refresh off'}
            </button>
            <button
              type="button"
              className="hg-jr-btn hg-jr-btn-ghost"
              onClick={() => loadJourney({ quiet: true })}
              disabled={!selected}
            >
              <Icon name="arrow-clockwise" /> Refresh
            </button>
          </div>
        </div>
      </section>

      {toast && (
        <div className={`hg-jr-toast ${toast.variant === 'error' ? 'is-error' : ''}`} role="status" aria-live="polite">
          <Icon name={toast.variant === 'error' ? 'exclamation-triangle' : 'check-circle'} />
          {toast.text}
        </div>
      )}

      {bookingStatus === 'loading' && (
        <div className="hg-jr-panel p-4 text-center" role="status">
          <span className="hg-jr-spinner" aria-hidden="true" />
          <p className="mt-3 mb-0">Loading your active bookings…</p>
        </div>
      )}

      {bookingStatus === 'error' && (
        <div className="hg-jr-panel p-4 text-center" role="alert">
          <h2 className="h5 mb-1">Could not load bookings</h2>
          <p className="small mb-0">Refresh the page or try again in a moment.</p>
        </div>
      )}

      {bookingStatus === 'ready' && activeBookings.length === 0 && (
        <div className="hg-jr-panel p-4 text-center">
          <span className="hg-jr-empty-icon" aria-hidden="true"><Icon name="geo-alt" /></span>
          <h2 className="h5 mt-3 mb-1">No active journey right now</h2>
          <p className="small mb-0">
            Live tracking becomes available once a booking is confirmed or in progress.
          </p>
        </div>
      )}

      {activeBookings.length > 0 && (
        <>
          <div className="hg-jr-bookings" role="tablist" aria-label="Active bookings">
            {activeBookings.map((booking, index) => {
              const active = selected?.id === booking.id
              return (
                <button
                  key={booking.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`hg-jr-booking hg-jr-enter ${active ? 'is-active' : ''}`}
                  style={{ animationDelay: `${Math.min(index, 6) * 35}ms` }}
                  onClick={() => setSelectedId(booking.id)}
                >
                  <span className="hg-jr-booking-title">{booking.serviceTitle || 'Service booking'}</span>
                  <span className="hg-jr-booking-meta">
                    {booking.bookingReference || `#${booking.id}`} ·{' '}
                    {String(booking.status || '').replace('_', ' ')}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="row g-3 g-lg-4">
            <div className="col-12 col-lg-7">
              <section className="hg-jr-panel p-3 p-lg-4 h-100" aria-label="Journey map">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                  <div>
                    <h2 className="hg-jr-section-title mb-1">Journey route</h2>
                    <p className="hg-jr-muted small mb-0">
                      {selected.serviceAddressSnapshot || selected.serviceCity || 'Service location'}
                    </p>
                  </div>
                  <span className={`hg-jr-status ${isLive ? 'is-live' : ''} ${updatePulse ? 'is-pulse' : ''}`}>
                    <span className="hg-jr-status-dot" aria-hidden="true" />
                    {isLive ? 'Live position' : 'Awaiting provider'}
                    {isLive && updatePulse && <span className="hg-jr-status-new">New update</span>}
                  </span>
                </div>

                <div className={`hg-jr-map ${updatePulse ? 'is-pulse' : ''}`} aria-live="polite">
                  <svg className="hg-jr-map-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <path className="hg-jr-grid-line" d="M0 25 H100 M0 50 H100 M0 75 H100 M25 0 V100 M50 0 V100 M75 0 V100" />
                    <path className="hg-jr-route-bg" d="M18 72 C 38 72, 48 44, 80 28" />
                    <path className="hg-jr-route-line" d="M18 72 C 38 72, 48 44, 80 28" />
                    {trail.length > 1 && (
                      <polyline
                        className="hg-jr-trail-line"
                        points={trail
                          .slice()
                          .reverse()
                          .map((point) => {
                            const pos = markerPosition(point, selected)
                            return `${pos.left},${pos.top}`
                          })
                          .join(' ')}
                      />
                    )}
                  </svg>
                  <span className="hg-jr-pin-destination" style={{ left: '80%', top: '28%' }} aria-hidden="true">
                    <Icon name="flag-fill" />
                  </span>
                  <span
                    className={`hg-jr-marker ${isLive ? 'is-live' : ''}`}
                    style={{ left: `${marker.left}%`, top: `${marker.top}%` }}
                    aria-hidden="true"
                  >
                    <span className="hg-jr-marker-ring" />
                    <span className="hg-jr-marker-dot"><Icon name="geo-alt-fill" /></span>
                  </span>
                  <div className="hg-jr-map-legend">
                    <Icon name="geo-alt-fill" /> {isLive ? 'Live provider location' : 'Waiting for live location'}
                  </div>
                </div>

                <div className="row g-2 mt-3">
                  <div className="col-6 col-md-3">
                    <div className={`hg-jr-stat ${updatePulse ? 'is-pulse' : ''}`}>
                      <span className="hg-jr-stat-label">Last update</span>
                      <strong className="hg-jr-stat-value">{lastUpdateLabel}</strong>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="hg-jr-stat">
                      <span className="hg-jr-stat-label">Synced</span>
                      <strong className="hg-jr-stat-value">{syncLabel}</strong>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="hg-jr-stat">
                      <span className="hg-jr-stat-label">Accuracy</span>
                      <strong className="hg-jr-stat-value">
                        {latest?.accuracyMeters != null ? `±${Number(latest.accuracyMeters).toFixed(0)} m` : '—'}
                      </strong>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="hg-jr-stat">
                      <span className="hg-jr-stat-label">Points</span>
                      <strong className="hg-jr-stat-value">{history.length}</strong>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="hg-jr-stat">
                      <span className="hg-jr-stat-label">Last coordinates</span>
                      <strong className="hg-jr-stat-value text-truncate" title={formatCoords(latest)}>
                        {formatCoords(latest)}
                      </strong>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div className="col-12 col-lg-5">
              <section className="hg-jr-panel p-3 p-lg-4 h-100" aria-label={isProvider ? 'Share journey controls' : 'Tracking details'}>
                <h2 className="hg-jr-section-title mb-1">
                  {isProvider ? 'Share your journey' : 'Sharing status'}
                </h2>
                <p className="hg-jr-muted small mb-3">
                  {isProvider
                    ? 'Start a session, then send GPS points as you travel. You can stop sharing at any time.'
                    : 'Your provider controls when location sharing starts and stops for this booking.'}
                </p>

                {isProvider && (
                  <div className="d-grid gap-2 mb-3">
                    {!isLive ? (
                      <button
                        type="button"
                        className="hg-jr-btn hg-jr-btn-primary"
                        disabled={Boolean(busy)}
                        onClick={() => runAction('start', () => startJourney(selected.id), 'Journey sharing started.')}
                      >
                        <Icon name="broadcast" /> {busy === 'start' ? 'Starting…' : 'Start sharing'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="hg-jr-btn hg-jr-btn-outline"
                        disabled={Boolean(busy)}
                        onClick={() =>
                          runAction(
                            'stop',
                            async () => {
                              stopLiveShare()
                              await stopJourney(selected.id)
                            },
                            'Journey sharing stopped.',
                          )
                        }
                      >
                        <Icon name="stop-circle" /> {busy === 'stop' ? 'Stopping…' : 'Stop sharing'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="hg-jr-btn hg-jr-btn-ghost"
                      disabled={!isLive || Boolean(busy)}
                      onClick={useDeviceLocation}
                    >
                      <Icon name="crosshair" /> {busy === 'device' ? 'Locating…' : 'Send my location once'}
                    </button>
                    <button
                      type="button"
                      className={`hg-jr-btn ${liveShare ? 'hg-jr-btn-primary' : 'hg-jr-btn-ghost'}`}
                      disabled={!isLive || Boolean(busy)}
                      onClick={toggleLiveShare}
                      aria-pressed={liveShare}
                    >
                      <Icon name={liveShare ? 'broadcast-pin' : 'broadcast'} />{' '}
                      {liveShare ? 'Live sharing on' : 'Start continuous live sharing'}
                    </button>
                    <div className="hg-jr-manual">
                      <div className="row g-2">
                        <div className="col-6">
                          <label className="form-label small mb-1" htmlFor="jr-lat">Latitude</label>
                          <input
                            id="jr-lat"
                            className="form-control form-control-sm"
                            type="number"
                            step="any"
                            placeholder="5.6037"
                            value={latInput}
                            onChange={(e) => setLatInput(e.target.value)}
                            disabled={!isLive}
                          />
                        </div>
                        <div className="col-6">
                          <label className="form-label small mb-1" htmlFor="jr-lng">Longitude</label>
                          <input
                            id="jr-lng"
                            className="form-control form-control-sm"
                            type="number"
                            step="any"
                            placeholder="-0.1870"
                            value={lngInput}
                            onChange={(e) => setLngInput(e.target.value)}
                            disabled={!isLive}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="hg-jr-btn hg-jr-btn-primary mt-2 w-100"
                        disabled={!isLive || Boolean(busy) || !latInput || !lngInput}
                        onClick={sendMyLocation}
                      >
                        <Icon name="send" /> {busy === 'manual' ? 'Sending…' : 'Send location point'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="hg-jr-note">
                  <Icon name="shield-lock" />
                  <span>
                    {isProvider
                      ? 'Your location is only shared with this booking’s customer while the session is active.'
                      : 'Consent-based tracking: no location is collected until the provider starts a session.'}
                  </span>
                </div>

                <div className="d-flex align-items-center justify-content-between gap-2 mt-4 mb-2 flex-wrap">
                  <h3 className="hg-jr-section-title mb-0">Recent updates</h3>
                  <span className={`hg-jr-feed ${isLive ? 'is-live' : ''}`}>
                    <span className="hg-jr-feed-dot" aria-hidden="true" />
                    {isLive ? (autoRefresh ? 'Connected · live updates' : 'Live session · refresh paused') : 'Waiting for session'}
                  </span>
                </div>
                {trackingStatus === 'loading' && <p className="small mb-0">Loading updates…</p>}
                {trackingStatus === 'ready' && trail.length === 0 && (
                  <p className="hg-jr-muted small mb-0">No GPS points shared yet.</p>
                )}
                {trail.length > 0 && (
                  <ol className="hg-jr-trail list-unstyled mb-0">
                    {trail.map((point, index) => (
                      <li key={point.id ?? `${point.recordedAt}-${index}`} className="hg-jr-trail-item hg-jr-enter" style={{ animationDelay: `${index * 30}ms` }}>
                        <span className="hg-jr-trail-dot" aria-hidden="true" />
                        <div className="min-w-0">
                          <strong>{Number(point.latitude).toFixed(5)}, {Number(point.longitude).toFixed(5)}</strong>
                          <div className="hg-jr-muted small">
                            {shortTime(point.recordedAt)}
                            {point.accuracyMeters != null && ` · ±${Number(point.accuracyMeters).toFixed(0)}m`}
                            {point.speedMps != null && ` · ${(Number(point.speedMps) * 3.6).toFixed(0)} km/h`}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
