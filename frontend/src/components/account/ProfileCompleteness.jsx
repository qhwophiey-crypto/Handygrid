import { Alert } from 'react-bootstrap'
import { Link } from 'react-router'
import { profileCompleteness } from '../../features/account/completeness'

/**
 * The completeness indicator (flow 7): the wizard is skippable, so the
 * account shows what is missing instead of nagging. The same pure source
 * feeds the wizard and the customer-home nudge — they cannot disagree.
 *
 * @param {object} props
 * @param {import('../../services/authService').AuthUser} props.user
 * @param {{ isDefault: boolean }[]} [props.addresses]
 * @param {string} [props.nudgeTo] Where "finish" goes (default: the wizard).
 * @returns {JSX.Element}
 */
export default function ProfileCompleteness({ user, addresses = [], nudgeTo = '/app/profile-setup' }) {
  const { steps, done, total, ratio } = profileCompleteness(user, addresses)

  return (
    <section
      className="hg-completeness p-3 rounded-3"
      style={{ background: 'var(--hg-surface)' }}
      aria-label="Profile completeness"
      data-testid="profile-completeness"
    >
      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
        <strong>Your profile</strong>
        <span
          className="hg-numeric"
          style={{ color: 'var(--hg-fg-muted)' }}
          aria-label={`${done} of ${total} steps done`}
        >
          {done}/{total}
        </span>
      </div>
      <div
        className="progress mb-2"
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label="Profile completeness"
        style={{ height: '0.4rem' }}
      >
        <div
          className="progress-bar"
          style={{ width: `${ratio * 100}%`, background: 'var(--hg-primary)' }}
        />
      </div>
      <ul className="list-unstyled d-flex flex-column gap-1 mb-0" style={{ fontSize: '0.9rem' }}>
        {steps.map((step) => (
          <li
            key={step.id}
            className="d-flex align-items-center gap-2"
            style={{ color: step.done ? 'var(--hg-fg)' : 'var(--hg-fg-muted)' }}
          >
            <span aria-hidden="true">{step.done ? '✓' : '○'}</span>
            <span>{step.label}</span>
            <span className="visually-hidden">
              {step.done ? 'complete' : 'not done yet'}
            </span>
          </li>
        ))}
      </ul>
      {done < total && (
        <Alert variant="none" className="mt-2 mb-0 p-0 border-0 d-flex align-items-center gap-2">
          <Link to={nudgeTo} className="btn btn-sm btn-outline-primary">
            {done === 0 ? 'Set up your profile' : 'Finish your profile'}
          </Link>
        </Alert>
      )}
    </section>
  )
}
