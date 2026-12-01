import { useEffect, useState } from 'react'
import { Alert, Badge, Button, ListGroup } from 'react-bootstrap'
import {
  fetchSessions,
  revokeOtherSessions,
  revokeSession,
} from '../../../../services/accountService'

/**
 * Active sessions surface (A-10/A-11): every signed-in device, the current
 * one marked (contract-issue #10 — the marker is ASSUMED until the API
 * confirms), with sign-out-one and sign-out-others. Revoking a session
 * other than your own does not sign you out; this device's sign-out lives
 * in the account menu (that journey is PR #3's cross-tab logout).
 */
export default function SessionsPage() {
  const [sessions, setSessions] = useState(null)
  const [error, setError] = useState(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let alive = true
    fetchSessions()
      .then((list) => alive && setSessions(list))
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
  if (sessions === null) {
    return <p role="status">Loading your sessions…</p>
  }

  async function refresh() {
    setSessions(await fetchSessions())
  }

  async function signOutOne(session) {
    setWorking(true)
    try {
      await revokeSession(session.id)
      await refresh()
    } catch (cause) {
      setError(cause)
    } finally {
      setWorking(false)
    }
  }

  async function signOutOthers() {
    setWorking(true)
    try {
      await revokeOtherSessions()
      await refresh()
    } catch (cause) {
      setError(cause)
    } finally {
      setWorking(false)
    }
  }

  const others = sessions.filter((s) => !s.current)

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <h2 className="h5 mb-0">Your devices</h2>
        {others.length > 0 && (
          <Button
            variant="outline-danger"
            size="sm"
            disabled={working}
            onClick={signOutOthers}
            data-testid="revoke-others"
          >
            Sign out all other devices
          </Button>
        )}
      </div>

      <ListGroup variant="flush" className="rounded-3 overflow-hidden" data-testid="session-list">
        {sessions.map((session) => (
          <ListGroup.Item
            key={session.id}
            className="d-flex flex-wrap justify-content-between gap-2 align-items-center"
            style={{ background: 'var(--hg-surface)' }}
          >
            <div>
              <div className="d-flex align-items-center gap-2">
                <strong>{session.deviceLabel}</strong>
                {session.current && (
                  <Badge bg="none" className="hg-badge-elevated" data-testid="current-session">
                    this device
                  </Badge>
                )}
              </div>
              <div className="hg-numeric" style={{ color: 'var(--hg-fg-muted)' }}>
                signed in {new Date(session.createdAt).toLocaleDateString()} · expires{' '}
                {new Date(session.expiresAt).toLocaleDateString()}
              </div>
            </div>
            {!session.current && (
              <Button
                variant="outline-secondary"
                size="sm"
                disabled={working}
                onClick={() => signOutOne(session)}
              >
                Sign out
              </Button>
            )}
          </ListGroup.Item>
        ))}
      </ListGroup>

      <p className="mt-2 mb-0 small" style={{ color: 'var(--hg-fg-muted)' }}>
        Do not recognise one of these? Sign it out and change your password
        in security.
      </p>
    </div>
  )
}
