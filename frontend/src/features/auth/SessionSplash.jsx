import { brand } from '../../app/brand'
import BrandMark from '../../components/BrandMark'

/**
 * The "restoring your session" state (flow 5): rendered by guards while the
 * boot refresh + GET /users/me settle — a component, not a route, so no
 * protected screen or login form flashes. Also the root Suspense fallback in
 * main.jsx: lazy chunks (portal shells) show the same calm splash while
 * they load (PR #7).
 *
 * @param {object} props
 * @param {string} [props.label='Restoring your session…'] Splash copy.
 * @param {boolean} [props.inline=false] Demo/bounded variant: the showcase
 *   renders the splash inside a card — as a fixed overlay it would cover
 *   the whole page (PR #9 regression, caught by the smoke run).
 */
export default function SessionSplash({ label = 'Restoring your session…', inline = false }) {
  return (
    <div
      className={`hg-splash d-flex flex-column align-items-center justify-content-center text-center gap-3 py-5${inline ? ' hg-splash--inline' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="hg-splash-mark">
        <BrandMark size={44} />
      </span>
      <div>
        <p
          className="mb-1"
          style={{
            fontFamily: 'var(--hg-font-display)',
            fontSize: 'var(--hg-text-lg)',
          }}
        >
          {brand.name}
        </p>
        <p style={{ color: 'var(--hg-fg-muted)' }}>{label}</p>
      </div>
    </div>
  )
}
