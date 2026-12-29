/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Administrator account management, adapted to qhwophiey's separate
 * admin_users store. Lists existing ADMIN / SUPER_ADMIN accounts and creates
 * new ones through /api/v1/admin/accounts (SUPER_ADMIN only). New accounts
 * are active immediately and sign in at the dedicated /admin/login page.
 */
import { useEffect, useState } from 'react'
import usePageMeta from '../../hooks/usePageMeta.js'
import Icon from '../../components/common/Icon.jsx'
import { useAdminAuth } from '../../context/AdminAuthContext.jsx'
import {
  createAdminProfile,
  fetchAdminProfiles,
} from '../../services/adminProfilesService.js'

const emptyForm = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'ADMIN',
}

function roleLabel(profile) {
  return String(profile?.role || '').toUpperCase() === 'SUPER_ADMIN'
    ? 'Super Admin'
    : 'Admin'
}

export default function AdminProfilesPage() {
  usePageMeta({ title: 'Admin Accounts: Administration' })

  const { user } = useAdminAuth()
  const isSuperAdmin = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN'

  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(isSuperAdmin)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    if (!isSuperAdmin) return undefined
    let cancelled = false
    ;(async () => {
      try {
        const list = await fetchAdminProfiles()
        if (!cancelled) setProfiles(list)
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load administrator accounts.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isSuperAdmin])

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!isSuperAdmin) return
    setError('')
    setNotice('')

    const clientErrors = {}
    if (!form.firstName.trim()) clientErrors.firstName = 'Enter the first name.'
    else if (form.firstName.trim().length > 60) clientErrors.firstName = 'First name is up to 60 characters.'
    if (!form.lastName.trim()) clientErrors.lastName = 'Enter the last name.'
    else if (form.lastName.trim().length > 60) clientErrors.lastName = 'Last name is up to 60 characters.'
    if (!form.email.trim()) clientErrors.email = 'Enter the email address.'
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      clientErrors.email = 'Enter a valid email address.'
    }
    if (!form.password) clientErrors.password = 'Enter a password.'
    else if (form.password.length < 8 || form.password.length > 64) {
      clientErrors.password = 'Use 8 to 64 characters.'
    }
    if (form.password && form.confirmPassword !== form.password) {
      clientErrors.confirmPassword = 'Passwords do not match.'
    }
    setFieldErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    setBusy(true)
    try {
      const created = await createAdminProfile({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: form.role,
      })
      setProfiles((list) =>
        [...list, created].sort((a, b) => String(a.email).localeCompare(String(b.email))),
      )
      setForm(emptyForm)
      setNotice(`Admin account created for ${created.email}. They can sign in at /admin/login.`)
    } catch (err) {
      const mapped = {}
      ;(err.fieldErrors ?? []).forEach((fe) => {
        mapped[fe.field] = fe.message
      })
      if (err.code === 'EMAIL_TAKEN') {
        mapped.email = 'This email already has an administrator account.'
      }
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped)
      } else if (err.code === 'EMAIL_TAKEN') {
        setError('This email already has an administrator account.')
      } else {
        setError(err.message || 'Could not create the admin account.')
      }
    } finally {
      setBusy(false)
    }
  }

  if (!isSuperAdmin) {
    return (
      <div className="hg-admin-panel" role="alert">
        <h2 className="h6 fw-bold text-hg-navy mb-2">Super Administrator access required</h2>
        <p className="small text-secondary mb-0">
          Only Super Administrators can view or create administrator accounts.
        </p>
      </div>
    )
  }

  const inputClass = (field) =>
    `form-control form-control-sm${fieldErrors[field] ? ' is-invalid' : ''}`

  const fieldError = (field) =>
    fieldErrors[field] ? (
      <div className="invalid-feedback d-block">{fieldErrors[field]}</div>
    ) : null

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

      <div className="hg-admin-panel mb-4">
        <h3 className="h6 fw-bold text-hg-navy mb-1">Create administrator</h3>
        <p className="small text-secondary mb-3">
          New admins are active immediately. They sign in at the dedicated admin sign in page.
        </p>
        <form onSubmit={handleSubmit} noValidate>
          <div className="row g-3">
            <div className="col-md-6 col-12">
              <label htmlFor="admin-first-name" className="form-label small">
                First name
              </label>
              <input
                id="admin-first-name"
                type="text"
                className={inputClass('firstName')}
                value={form.firstName}
                onChange={setField('firstName')}
                autoComplete="given-name"
              />
              {fieldError('firstName')}
            </div>
            <div className="col-md-6 col-12">
              <label htmlFor="admin-last-name" className="form-label small">
                Last name
              </label>
              <input
                id="admin-last-name"
                type="text"
                className={inputClass('lastName')}
                value={form.lastName}
                onChange={setField('lastName')}
                autoComplete="family-name"
              />
              {fieldError('lastName')}
            </div>
            <div className="col-md-6 col-12">
              <label htmlFor="admin-email" className="form-label small">
                Email address
              </label>
              <input
                id="admin-email"
                type="email"
                className={inputClass('email')}
                value={form.email}
                onChange={setField('email')}
                autoComplete="off"
              />
              {fieldError('email')}
            </div>
            <div className="col-md-6 col-12">
              <label htmlFor="admin-role" className="form-label small">
                Role
              </label>
              <select
                id="admin-role"
                className="form-select form-select-sm"
                value={form.role}
                onChange={setField('role')}
              >
                <option value="ADMIN">Administrator</option>
                <option value="SUPER_ADMIN">Super Administrator</option>
              </select>
              {fieldError('role')}
            </div>
            <div className="col-md-6 col-12">
              <label htmlFor="admin-password" className="form-label small">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                className={inputClass('password')}
                value={form.password}
                onChange={setField('password')}
                autoComplete="new-password"
              />
              {fieldError('password')}
            </div>
            <div className="col-md-6 col-12">
              <label htmlFor="admin-confirm-password" className="form-label small">
                Confirm password
              </label>
              <input
                id="admin-confirm-password"
                type="password"
                className={inputClass('confirmPassword')}
                value={form.confirmPassword}
                onChange={setField('confirmPassword')}
                autoComplete="new-password"
              />
              {fieldError('confirmPassword')}
            </div>
            <div className="col-12">
              <button type="submit" className="btn btn-sm hg-btn-primary" disabled={busy}>
                {busy ? 'Creating...' : 'Create admin account'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="hg-admin-panel">
        <h3 className="h6 fw-bold text-hg-navy mb-3">Administrator accounts</h3>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={3} className="text-secondary">
                    Loading administrator accounts...
                  </td>
                </tr>
              ) : profiles.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-secondary">
                    No administrator accounts found.
                  </td>
                </tr>
              ) : (
                profiles.map((profile) => (
                  <tr key={profile.id || profile.email}>
                    <td className="text-hg-navy">
                      {[profile.firstName, profile.lastName].filter(Boolean).join(' ') || '-'}
                    </td>
                    <td className="text-hg-navy">{profile.email}</td>
                    <td>
                      <span className="hg-admin-role-badge">{roleLabel(profile)}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
