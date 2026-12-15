import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import BrandMark from '../../components/BrandMark'
import FloatingLabelField from '../../components/forms/FloatingLabelField'
import PasswordField from '../../components/forms/PasswordField'
import SubmitButton from '../../components/forms/SubmitButton'
import usePageMeta from '../../hooks/usePageMeta'
import { sanitiseReturnTo } from '../../routes/guards'
import {
  getAdminToken,
  loginAdmin,
} from '../../services/adminAuthService'

/**
 * Dedicated administrator sign in (/admin/login). Standalone minimal
 * chrome: brand at the top left, one centered card, and a tiny footer
 * line. There are no public navigation links, no footer columns, no
 * social sign in button and no remember me control on this page.
 *
 * Errors stay generic on a 401 so the page never reveals whether an email
 * has an account or whether the password was the wrong part. A 403 shows
 * the backend detail verbatim, for example an inactive admin account.
 */

const GENERIC_ADMIN_ERROR =
  'We could not verify those details. Check them and try again.'

export default function AdminLoginPage() {
  usePageMeta({
    title: 'Admin sign in',
    description: 'Sign in to the Handy Grid administration portal.',
  })

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  // Captured once on mount: a token stored by this page's own successful
  // submit must not bounce the navigation away from its returnTo target.
  const [signedInAtMount] = useState(() => Boolean(getAdminToken()))
  const errorAlertRef = useRef(null)

  const returnTo = sanitiseReturnTo(searchParams.get('returnTo'))

  useEffect(() => {
    if (formError) errorAlertRef.current?.focus()
  }, [formError])

  useEffect(() => {
    if (fieldErrors.email) {
      document.getElementById('admin-login-email')?.focus()
    } else if (fieldErrors.password) {
      document.getElementById('admin-login-password')?.focus()
    }
  }, [fieldErrors.email, fieldErrors.password])

  // An administrator who was already signed in on arrival goes straight
  // to the portal home.
  if (signedInAtMount) {
    return <Navigate to="/admin" replace />
  }

  /**
   * @param {React.FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    const errors = {}
    if (!email.trim()) {
      errors.email = 'Enter your email address.'
    }
    if (!password) {
      errors.password = 'Enter your password.'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setFormError(null)
    setSubmitting(true)
    try {
      await loginAdmin(email.trim().toLowerCase(), password)
      const target =
        returnTo && !returnTo.startsWith('/admin/login') ? returnTo : '/admin'
      navigate(target, { replace: true })
    } catch (error) {
      if (error?.status === 401) {
        setFormError(GENERIC_ADMIN_ERROR)
      } else if (error?.status === 403) {
        setFormError(error.message || 'This admin account is not active.')
      } else {
        setFormError(error?.message || GENERIC_ADMIN_ERROR)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="d-flex flex-column"
      style={{ minHeight: '100vh', background: 'var(--hg-bg)' }}
    >
      <header className="py-3">
        <div className="container d-flex align-items-center gap-2">
          <BrandMark size={30} />
          <span
            className="fw-semibold"
            style={{
              fontFamily: 'var(--hg-font-display)',
              fontSize: 'var(--hg-text-lg)',
              letterSpacing: 'var(--hg-tracking-tight)',
              color: 'var(--hg-fg)',
            }}
          >
            Handy Grid
          </span>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="flex-grow-1 d-flex align-items-center justify-content-center px-3 py-5"
      >
        <div className="w-100" style={{ maxWidth: '26rem' }}>
          <div
            className="border rounded-4 p-4 p-sm-5"
            style={{
              background: 'var(--hg-surface-raised)',
              borderColor: 'var(--hg-border)',
            }}
          >
            <h1
              className="mb-1"
              style={{
                fontFamily: 'var(--hg-font-display)',
                fontSize: 'var(--hg-text-2xl)',
                letterSpacing: 'var(--hg-tracking-tight)',
              }}
            >
              Admin sign in
            </h1>
            <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
              For Handy Grid administrators. Customer and provider accounts
              sign in on the main sign in page.
            </p>

            {formError ? (
              <div
                ref={errorAlertRef}
                className="alert alert-danger mb-3"
                role="alert"
                tabIndex={-1}
              >
                {formError}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="hg-form-stack">
              <FloatingLabelField
                id="admin-login-email"
                label="Email"
                name="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={fieldErrors.email}
                disabled={submitting}
              />
              <PasswordField
                id="admin-login-password"
                label="Password"
                autoComplete="current-password"
                showCapsLockHint
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={fieldErrors.password}
                disabled={submitting}
              />
              <SubmitButton loading={submitting}>
                Sign in to admin
              </SubmitButton>
            </form>
          </div>
        </div>
      </main>

      <footer className="py-3">
        <p
          className="small text-center mb-0"
          style={{ color: 'var(--hg-fg-muted)' }}
        >
          Handy Grid · Takoradi, Ghana
        </p>
      </footer>
    </div>
  )
}
