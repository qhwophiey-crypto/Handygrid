import { Link } from 'react-router'
import { brand } from '../../app/brand'
import BrandMark from '../../components/BrandMark'

/**
 * Temporary placeholder for auth routes whose screens land in later slices
 * (register: PR #4, verify: PR #5, forgot-password: PR #6). Honest, branded,
 * and deleted with each arriving screen — never a fake form.
 *
 * @param {object} props
 * @param {string} props.title The arriving screen's name.
 * @param {string} props.note One sentence about what it will do.
 */
export default function ComingSoon({ title, note }) {
  return (
    <div className="mx-auto text-center py-4" style={{ maxWidth: '32rem' }}>
      <BrandMark size={40} />
      <h1
        className="mt-3 mb-3"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        {title} is on its way
      </h1>
      <p className="mb-4" style={{ color: 'var(--hg-fg-muted)' }}>
        {note} This screen arrives in the next release of {brand.shortName}.
      </p>
      <div className="d-flex flex-column flex-sm-row justify-content-center gap-2">
        <Link to="/auth/login" className="btn btn-primary hg-submit">
          Back to sign in
        </Link>
        <Link to="/" className="btn btn-outline-primary hg-submit" style={{ color: 'var(--hg-fg)' }}>
          Home
        </Link>
      </div>
    </div>
  )
}
