import { useEffect, useState } from 'react'
import { Alert, Form, ListGroup } from 'react-bootstrap'
import {
  fetchPreferences,
  savePreferences,
} from '../../../../services/accountService'

/**
 * Notification preferences (flow 7: the "notification-preferences hook" —
 * A-14 ASSUMED shape): booking updates by email/SMS and marketing by
 * email/SMS. Saves per toggle through the PATCH; a failed save rolls the
 * toggle back and says so (ui-spec §3: errors name the recovery).
 */
const PREFERENCES = [
  {
    flag: 'emailBookingUpdates',
    label: 'Booking updates by email',
    help: 'Confirmations, reminders and status changes for your jobs.',
  },
  {
    flag: 'smsBookingUpdates',
    label: 'Booking updates by SMS',
    help: 'The same updates, as text messages.',
  },
  {
    flag: 'emailMarketing',
    label: 'Tips and offers by email',
    help: 'Occasional news about Handy Grid — never more than monthly.',
  },
  {
    flag: 'smsMarketing',
    label: 'Tips and offers by SMS',
    help: 'Rare, and only for major news.',
  },
]

export default function NotificationsPage() {
  const [preferences, setPreferences] = useState(null)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let alive = true
    fetchPreferences()
      .then((value) => alive && setPreferences(value))
      .catch((cause) => alive && setError(cause))
    return () => {
      alive = false
    }
  }, [])

  if (error) {
    return (
      <Alert variant="danger" role="alert">
        {error.message}
      </Alert>
    )
  }
  if (preferences === null) {
    return <p role="status">Loading your preferences…</p>
  }

  async function toggle(flag, value) {
    const previous = preferences[flag]
    setSaved(false)
    // Optimistic: the toggle flips now; a failed save rolls it back.
    setPreferences({ ...preferences, [flag]: value })
    try {
      const saved1 = await savePreferences({ [flag]: value })
      setPreferences(saved1)
      setSaved(true)
    } catch (cause) {
      setPreferences({ ...preferences, [flag]: previous })
      setError(cause)
    }
  }

  return (
    <div>
      <h2 className="h5 mb-2">Notifications</h2>
      <p className="mb-3" style={{ color: 'var(--hg-fg-muted)' }}>
        Choose how Handy Grid reaches you. Booking updates are the ones your
        jobs depend on — marketing is easy to switch off.
      </p>
      <ListGroup variant="flush" className="rounded-3 overflow-hidden" data-testid="notification-preferences">
        {PREFERENCES.map((preference) => (
          <ListGroup.Item
            key={preference.flag}
            style={{ background: 'var(--hg-surface)' }}
          >
            <Form.Check
              id={`pref-${preference.flag}`}
              type="switch"
              label={<strong>{preference.label}</strong>}
              checked={Boolean(preferences[preference.flag])}
              onChange={(e) => toggle(preference.flag, e.target.checked)}
            />
            <p className="mb-0 small" style={{ color: 'var(--hg-fg-muted)' }}>
              {preference.help}
            </p>
          </ListGroup.Item>
        ))}
      </ListGroup>
      {saved && (
        <Alert variant="success" className="mt-2" role="status">
          Preferences saved.
        </Alert>
      )}
    </div>
  )
}
