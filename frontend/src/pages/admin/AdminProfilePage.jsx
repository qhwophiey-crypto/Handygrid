/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Administrator profile — identity, role and session summary for the
 * signed-in admin, plus change-password (connected once the API exists) and
 * sign-out. Complements the topbar sign-out verified in Increment 1.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import usePageMeta from '../../hooks/usePageMeta.js';
import { useAdminAuth } from '../../context/AdminAuthContext.jsx';
import { changePassword } from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

export default function AdminProfilePage() {
  usePageMeta({ title: 'Administrator Profile: Administration' });

  const navigate = useNavigate();
  const { user, logout } = useAdminAuth();
  const adminRole = user?.role || null;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  const displayName = fullName || user?.displayName || user?.email || 'Administrator';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!currentPassword || !newPassword) {
      setError('Both current and new password are required.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setNotice('Password updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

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
        <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
          <span className="hg-admin-avatar" style={{ width: 56, height: 56, fontSize: '1.1rem' }}>
            {initials}
          </span>
          <div>
            <p className="fw-bold text-hg-navy mb-1 h5">{displayName}</p>
            <span className="hg-admin-role-badge">
              {adminRole || 'ADMINISTRATOR'}
            </span>
          </div>
        </div>

        <dl className="row mb-0 small">
          <dt className="col-sm-3 text-secondary">Email</dt>
          <dd className="col-sm-9 text-hg-navy">{user?.email}</dd>

          <dt className="col-sm-3 text-secondary">Role</dt>
          <dd className="col-sm-9 text-hg-navy">
            {adminRole || 'ADMINISTRATOR'}: full access to marketplace
            operations, financial settings and sensitive data
          </dd>

          <dt className="col-sm-3 text-secondary">Portal</dt>
          <dd className="col-sm-9 text-hg-navy">HandyGrid Administration Portal</dd>
        </dl>
      </div>

      <div className="hg-admin-panel mb-4">
        <h3 className="h6 fw-bold text-hg-navy mb-3">Change password</h3>
        <form onSubmit={handleSubmit} noValidate>
          <div className="row g-3">
            <div className="col-12">
              <label htmlFor="current-password" className="form-label small">Current password</label>
              <input
                id="current-password"
                type="password"
                className="form-control form-control-sm"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className="col-md-6 col-12">
              <label htmlFor="new-password" className="form-label small">New password</label>
              <input
                id="new-password"
                type="password"
                className="form-control form-control-sm"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="col-md-6 col-12">
              <label htmlFor="confirm-password" className="form-label small">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                className="form-control form-control-sm"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="col-12">
              <button type="submit" className="btn btn-sm hg-btn-primary" disabled={busy}>
                <Icon name="key" className="me-1" />
                Update password
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="hg-admin-panel">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h3 className="h6 fw-bold text-hg-navy mb-1">Session</h3>
            <p className="small text-secondary mb-0">
              Sign out of the Administration Portal on this device.
            </p>
          </div>
          <button type="button" className="btn btn-sm hg-btn-outline" onClick={handleSignOut}>
            <Icon name="box-arrow-right" className="me-1" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}