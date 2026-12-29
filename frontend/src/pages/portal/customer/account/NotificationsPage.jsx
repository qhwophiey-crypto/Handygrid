import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Alert, Form } from 'react-bootstrap'
import Icon from '../../../../components/common/Icon'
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
    icon: 'envelope',
  },
  {
    flag: 'smsBookingUpdates',
    label: 'Booking updates by SMS',
    help: 'The same updates, as text messages.',
    icon: 'phone',
  },
  {
    flag: 'emailMarketing',
    label: 'Tips and offers by email',
    help: 'Occasional news about Handy Grid — never more than monthly.',
    icon: 'lightbulb',
  },
  {
    flag: 'smsMarketing',
    label: 'Tips and offers by SMS',
    help: 'Rare, and only for major news.',
    icon: 'chat-square-text',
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
      <div className="hg-ntf-root">
        <Alert variant="danger" role="alert">
          {error.message}
        </Alert>
      </div>
    )
  }
  if (preferences === null) {
    return (
      <div className="hg-ntf-root" role="status">
        <p>Loading your preferences…</p>
      </div>
    )
  }

  async function toggle(flag, value) {
    const previous = preferences[flag]
    setSaved(false)
    setError(null)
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
    <div className="hg-ntf-root">
      <section className="hg-ntf-hero">
        <div className="hg-ntf-hero-glow" aria-hidden="true" />
        <div className="position-relative">
          <p className="hg-ntf-kicker mb-2">Account settings</p>
          <h2 className="hg-ntf-title mb-2">Notifications</h2>
          <p className="hg-ntf-subtitle mb-3">
            Choose how Handy Grid reaches you. Booking updates are the ones your
            jobs depend on — marketing is easy to switch off.
          </p>
          <Link to="/app/inbox" className="hg-ntf-btn hg-ntf-btn-primary">
            <Icon name="bell" /> View notification centre
          </Link>
        </div>
      </section>

      {saved && (
        <div className="hg-ntf-toast" role="status" aria-live="polite">
          <Icon name="check-circle" /> Preferences saved.
        </div>
      )}
      {error && (
        <Alert variant="danger" role="alert" className="mb-0">
          {error.message}
        </Alert>
      )}

      <div className="hg-ntf-pref-list" data-testid="notification-preferences">
        {PREFERENCES.map((preference) => (
          <div key={preference.flag} className="hg-ntf-pref-item">
            <div className="d-flex gap-3 align-items-start min-w-0">
              <span className="hg-ntf-icon" aria-hidden="true">
                <Icon name={preference.icon} />
              </span>
              <div className="min-w-0">
                <label
                  className="hg-ntf-pref-label d-block"
                  htmlFor={`pref-${preference.flag}`}
                >
                  {preference.label}
                </label>
                <p className="hg-ntf-pref-help">{preference.help}</p>
              </div>
            </div>
            <Form.Check
              id={`pref-${preference.flag}`}
              type="switch"
              aria-label={preference.label}
              checked={Boolean(preferences[preference.flag])}
              onChange={(e) => toggle(preference.flag, e.target.checked)}
              className="mb-0 flex-shrink-0"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
