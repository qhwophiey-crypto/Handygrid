import { useEffect, useState } from 'react'
import { ListGroup } from 'react-bootstrap'
import { Link } from 'react-router'
import { useAuth } from '../../../../context/AuthContext'
import { fetchAddresses } from '../../../../services/accountService'
import ProfileCompleteness from '../../../../components/account/ProfileCompleteness'

/**
 * Account overview (the account index): who you are, what is still missing
 * (the completeness indicator — flow 7), and the way into each surface.
 */
export default function AccountHome() {
  const { user } = useAuth()
  const [addresses, setAddresses] = useState([])

  useEffect(() => {
    let alive = true
    fetchAddresses()
      .then((list) => alive && setAddresses(list))
      .catch(() => alive && setAddresses([]))
    return () => {
      alive = false
    }
  }, [])

  if (!user) return null

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ')

  return (
    <div>
      <h2 className="h4 mb-1">Welcome, {user.firstName}</h2>
      <p className="mb-3" style={{ color: 'var(--hg-fg-muted)' }}>
        Your details, security and preferences live here.
      </p>

      <div className="d-grid gap-3 d-lg-flex align-items-lg-start">
        <div style={{ minWidth: '16rem', maxWidth: '22rem' }}>
          <ProfileCompleteness user={user} addresses={addresses} nudgeTo="/app/profile-setup" />
        </div>
        <ListGroup
          variant="flush"
          className="flex-grow-1 rounded-3 overflow-hidden"
          style={{ background: 'var(--hg-surface)' }}
          data-testid="account-summary"
        >
          <ListGroup.Item className="d-flex justify-content-between gap-3">
            <span>Name</span>
            <strong className="text-end">{fullName || user.email}</strong>
          </ListGroup.Item>
          <ListGroup.Item className="d-flex justify-content-between gap-3">
            <span>Email</span>
            <strong className="text-end">
              {user.email}
              {user.emailVerifiedAt ? (
                <span className="text-success ms-1">✓ verified</span>
              ) : null}
            </strong>
          </ListGroup.Item>
          <ListGroup.Item className="d-flex justify-content-between gap-3">
            <span>Phone</span>
            <strong className="text-end">
              {user.phone}
              {user.phoneVerifiedAt ? (
                <span className="text-success ms-1">✓ verified</span>
              ) : null}
            </strong>
          </ListGroup.Item>
          <ListGroup.Item className="d-flex justify-content-between gap-3">
            <span>Default address</span>
            <strong className="text-end">
              {addresses.find((a) => a.isDefault)
                ? `${addresses.find((a) => a.isDefault).city}, ${addresses.find((a) => a.isDefault).region}`
                : 'None yet'}
            </strong>
          </ListGroup.Item>
        </ListGroup>
      </div>

      <p className="mt-3 mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
        Change things in{' '}
        <Link to="/app/account/details">details</Link>, protect it in{' '}
        <Link to="/app/account/security">security</Link>.
      </p>
    </div>
  )
}
