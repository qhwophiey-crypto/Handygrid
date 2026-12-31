import { Link } from 'react-router'
import { ArrowRight, Headphones, Lock, ShieldCheck } from '../common/LucideIcons.jsx'
import { bookingTypeHelp, bookingTypeLabels, formatPrice } from '../../utils/format'

/**
 * Sticky booking rail for the v7 service detail page. Keeps one primary Book
 * action per auth state: disabled while restoring, dashboard for signed-in
 * customers, and login with a return path for guests.
 */
export default function BookingPanel({ listing, status, isSignedIn, slug }) {
  const isRestoring = status === 'restoring'
  const bookingType = listing.bookingType === 'INSTANT' ? 'INSTANT' : 'REQUEST'
  const bookingLabel = bookingTypeLabels[bookingType] || 'Booking request'
  const bookingHelp =
    bookingTypeHelp[bookingType] || bookingTypeHelp.REQUEST
  const returnTo = `/auth/login?returnTo=/services/${encodeURIComponent(slug)}`

  return (
    <div className="sv-book">
      <span className="sv-book__glow" aria-hidden="true" />
      <div className="sv-book__price-row">
        <strong className="sv-book__price">
          {listing.pricing ? formatPrice(listing.pricing) : 'Quote on request'}
        </strong>
        <span className={`sv-book__type sv-book__type--${bookingType.toLowerCase()}`}>
          {bookingLabel}
        </span>
      </div>
      <p className="sv-book__help">{bookingHelp}</p>

      <ul className="sv-book__trust">
        <li>
          <ShieldCheck size={17} aria-hidden="true" />
          <span>Verified local providers</span>
        </li>
        <li>
          <Lock size={16} aria-hidden="true" />
          <span>Secure in-app payments</span>
        </li>
        <li>
          <Headphones size={16} aria-hidden="true" />
          <span>Support when you need it</span>
        </li>
      </ul>

      {isRestoring ? (
        <button type="button" className="ln-btn sv-book__cta" disabled>
          Book
        </button>
      ) : isSignedIn ? (
        <a href="/dashboard/customers" className="ln-btn sv-book__cta">
          Book
          <ArrowRight size={17} aria-hidden="true" />
        </a>
      ) : (
        <Link to={returnTo} className="ln-btn sv-book__cta">
          Book
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      )}

      <p className="sv-book__note" aria-live="polite">
        {isRestoring
          ? 'Checking your session...'
          : isSignedIn
            ? 'Continue to bookings in your dashboard.'
            : 'Sign in or create an account to continue.'}
      </p>

      <Link to="/services" className="sv-book__secondary">
        Compare other services
      </Link>
    </div>
  )
}
