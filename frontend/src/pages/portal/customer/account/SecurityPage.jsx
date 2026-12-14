import { useState } from 'react'
import { Alert, Button, Card } from 'react-bootstrap'
import { useNavigate } from 'react-router'
import { useAuth } from '../../../../context/AuthContext'
import { changePassword, deactivateAccount } from '../../../../services/accountService'
import { evaluatePassword } from '../../../../features/auth/passwordRules'
import PasswordField from '../../../../components/forms/PasswordField'

import PasswordChecklist from '../../../../components/forms/PasswordChecklist'
import SubmitButton from '../../../../components/forms/SubmitButton'

/**
 * Security surface (flow 7): change password, and deactivate — the only
 * destructive action in the account, behind password re-auth. Deactivation
 * lands on the designed DEACTIVATED screen (flow 1's status screens), the
 * same one the API's account-status model serves.
 */
export default function SecurityPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordSubmitting, setPasswordSubmitting] = useState(false)
  const [passwordError, setPasswordError] = useState(null)
  const [passwordSaved, setPasswordSaved] = useState(false)

  const [deactivatePassword, setDeactivatePassword] = useState('')
  const [deactivateError, setDeactivateError] = useState(null)
  const [deactivateSubmitting, setDeactivateSubmitting] = useState(false)

  if (!user) return null

  async function submitPassword(event) {
    event.preventDefault()
    setPasswordError(null)
    setPasswordSaved(false)
    setPasswordSubmitting(true)
    try {
      await changePassword({ currentPassword, newPassword })
      setPasswordSaved(true)
      setCurrentPassword('')
      setNewPassword('')
    } catch (error) {
      setPasswordError(error)
    } finally {
      setPasswordSubmitting(false)
    }
  }

  async function submitDeactivate(event) {
    event.preventDefault()
    setDeactivateError(null)
    setDeactivateSubmitting(true)
    try {
      await deactivateAccount(deactivatePassword)
      // The account is DEACTIVATED server-side and the session revoked.
      // Land on the PUBLIC status screen first — leaving the guarded route
      // before logout clears the user avoids the guard's login redirect
      // racing this navigation.
      navigate('/auth/status/deactivated', { replace: true })
      await logout()
    } catch (error) {
      setDeactivateError(error)
      setDeactivateSubmitting(false)
    }
  }

  const passwordField = (field) =>
    (passwordError?.fieldErrors ?? []).find((e) => e.field === field)?.message

  return (
    <div className="d-grid gap-3">
      <section aria-labelledby="password-heading">
        <h2 id="password-heading" className="h5 mb-2">Change password</h2>
        <form onSubmit={submitPassword} noValidate className="d-grid gap-2" style={{ maxWidth: '26rem' }}>
          <PasswordField
            id="current-password"
            label="Current password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            error={passwordField('currentPassword')}
            required
          />
          <PasswordField
            id="new-password"
            label="New password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={passwordField('newPassword')}
            required
          />
          <PasswordChecklist rules={evaluatePassword(newPassword)} />
          {passwordError && passwordError.status !== 422 && (
            <Alert variant="danger" role="alert">{passwordError.message}</Alert>
          )}
          {passwordSaved && (
            <Alert variant="success" role="status">
              Password changed. Use it next time you sign in.
            </Alert>
          )}
          <SubmitButton loading={passwordSubmitting}>Change password</SubmitButton>
        </form>
      </section>

      <Card border="danger" data-testid="danger-zone">
        <Card.Body>
          <h2 className="h5 mb-1 text-danger">Deactivate account</h2>
          <p className="mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
            Deactivating hides your profile and ends your bookings history
            access. Your account moves to a deactivated state — sign in again
            to ask support about restoring it.
          </p>
          <form onSubmit={submitDeactivate} noValidate className="d-grid gap-2" style={{ maxWidth: '26rem' }}>
            <PasswordField
              id="deactivate-password"
              label="Confirm with your password"
              autoComplete="current-password"
              value={deactivatePassword}
              onChange={(e) => setDeactivatePassword(e.target.value)}
              error={
                (deactivateError?.fieldErrors ?? []).find(
                  (e) => e.field === 'password',
                )?.message
              }
              required
            />
            {deactivateError && deactivateError.status !== 422 && (
              <Alert variant="danger" role="alert">{deactivateError.message}</Alert>
            )}
            <div>
              <Button
                variant="danger"
                type="submit"
                disabled={deactivateSubmitting || !deactivatePassword}
                data-testid="deactivate-confirm"
              >
                {deactivateSubmitting ? 'Deactivating…' : 'Deactivate my account'}
              </Button>
            </div>
          </form>
        </Card.Body>
      </Card>
    </div>
  )
}
