import { useState } from 'react'
import { Alert, Button, Card } from 'react-bootstrap'
import { useAuth } from '../../../../context/AuthContext'
import {
  updateProfile,
  uploadPhoto,
} from '../../../../services/accountService'
import ChangeIdentifierForm from '../../../../components/account/ChangeIdentifierForm'
import PhotoCropper from '../../../../components/account/PhotoCropper'
import FloatingLabelField from '../../../../components/forms/FloatingLabelField'
import SubmitButton from '../../../../components/forms/SubmitButton'

/**
 * Details surface (flow 7): photo (client-side crop ≤2 MB, server
 * authoritative), names (PATCH /users/me), and email/phone change — each via
 * the OTP component (inline; the /auth/verify route stays GuestOnly for
 * unauthenticated flows). Every mutation reloads the identity in place.
 */
export default function DetailsPage() {
  const { user, reloadUser } = useAuth()
  const [cropperOpen, setCropperOpen] = useState(false)

  const [firstName, setFirstName] = useState(user?.firstName ?? '')
  const [lastName, setLastName] = useState(user?.lastName ?? '')
  const [namesError, setNamesError] = useState(null)
  const [namesSubmitting, setNamesSubmitting] = useState(false)
  const [namesSaved, setNamesSaved] = useState(false)

  if (!user) return null

  async function saveNames(event) {
    event.preventDefault()
    setNamesError(null)
    setNamesSaved(false)
    setNamesSubmitting(true)
    try {
      await updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() })
      await reloadUser()
      setNamesSaved(true)
    } catch (error) {
      setNamesError(error)
    } finally {
      setNamesSubmitting(false)
    }
  }

  const fieldErrors = namesError?.fieldErrors ?? []
  const fieldMessage = (field) =>
    fieldErrors.find((e) => e.field === field)?.message

  return (
    <div className="d-grid gap-3">
      <section aria-labelledby="photo-heading">
        <h2 id="photo-heading" className="h5 mb-2">Profile photo</h2>
        <div className="d-flex align-items-center gap-3">
          {user.profileImageUrl ? (
            <img
              src={user.profileImageUrl}
              alt="Your profile photo"
              className="rounded-circle"
              width={64}
              height={64}
              data-testid="profile-photo"
            />
          ) : (
            <span
              aria-hidden="true"
              className="hg-account-avatar d-inline-flex align-items-center justify-content-center rounded-circle fw-semibold"
              style={{ width: '4rem', height: '4rem', fontSize: '1.3rem' }}
            >
              {(user.firstName?.[0] ?? user.email?.[0] ?? '?').toUpperCase()}
            </span>
          )}
          <div>
            <Button variant="outline-primary" size="sm" onClick={() => setCropperOpen(true)}>
              {user.profileImageUrl ? 'Change photo' : 'Add a photo'}
            </Button>
            <p className="mb-0 mt-1 small" style={{ color: 'var(--hg-fg-muted)' }}>
              JPG, PNG or WebP up to 2 MB. We crop it to a square.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="names-heading">
        <h2 id="names-heading" className="h5 mb-2">Your name</h2>
        <form onSubmit={saveNames} noValidate className="row g-2">
          <div className="col-sm-6">
            <FloatingLabelField
              id="account-first-name"
              label="First name"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              error={fieldMessage('firstName')}
              required
            />
          </div>
          <div className="col-sm-6">
            <FloatingLabelField
              id="account-last-name"
              label="Last name"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              error={fieldMessage('lastName')}
              required
            />
          </div>
          {namesError && namesError.status !== 422 && (
            <div className="col-12">
              <Alert variant="danger" role="alert">{namesError.message}</Alert>
            </div>
          )}
          {namesSaved && (
            <div className="col-12">
              <Alert variant="success" role="status">Name saved.</Alert>
            </div>
          )}
          <div className="col-12">
            <SubmitButton loading={namesSubmitting}>Save name</SubmitButton>
          </div>
        </form>
      </section>

      <Card style={{ background: 'var(--hg-surface)' }}>
        <Card.Body>
          <h2 className="h5 mb-1">Email address</h2>
          <p className="mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
            Currently <strong>{user.email}</strong>. Changing it needs a code
            sent to the new address.
          </p>
          <ChangeIdentifierForm channel="email" onConfirmed={reloadUser} />
        </Card.Body>
      </Card>

      <Card style={{ background: 'var(--hg-surface)' }}>
        <Card.Body>
          <h2 className="h5 mb-1">Phone number</h2>
          <p className="mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
            Currently <strong>{user.phone}</strong>. Changing it needs a code
            sent to the new number.
          </p>
          <ChangeIdentifierForm channel="phone" onConfirmed={reloadUser} />
        </Card.Body>
      </Card>

      <PhotoCropper
        open={cropperOpen}
        onClose={() => setCropperOpen(false)}
        onSave={async (blob) => {
          await uploadPhoto(blob)
          await reloadUser()
        }}
      />
    </div>
  )
}
