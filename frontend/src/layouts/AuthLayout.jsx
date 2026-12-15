import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { useRef } from 'react'
import { brand } from '../app/brand'
import BrandMark from '../components/BrandMark'
import ThemeToggle from '../components/ThemeToggle'

/**
 * Split-screen auth composition (ui-spec §1: the memorable detail): a branded
 * CSS-3D grid panel with layered depth and a subtle pointer parallax beside a
 * calm form panel. The panel collapses away below 992 px (mobile-first: the
 * form is the whole screen). One authored moment per surface — the panel is
 * it for the auth screens; reduced motion gets a still grid (global media
 * block). No WebGL anywhere.
 */
export default function AuthLayout() {
  const panelRef = useRef(null)

  /** @param {React.PointerEvent<HTMLDivElement>} event */
  function handlePointerMove(event) {
    const panel = panelRef.current
    if (!panel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const bounds = panel.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    panel.style.setProperty('--hg-parallax-x', `${(-x * 6).toFixed(2)}px`)
    panel.style.setProperty('--hg-parallax-y', `${(-y * 6).toFixed(2)}px`)
  }

  return (
    <div className="hg-auth-shell d-flex flex-column min-vh-100">
      <a className="hg-skip-link" href="#main">
        Skip to main content
      </a>
      <header className="border-bottom">
        <div className="container d-flex align-items-center justify-content-between py-3">
          <a
            className="d-inline-flex align-items-center gap-2 text-decoration-none"
            href="/"
          >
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
              {brand.name}
            </span>
          </a>
          <ThemeToggle />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="flex-grow-1 d-flex">
        <div className="container-xxl d-flex w-100 align-items-center py-4 py-lg-5">
          <section
            ref={panelRef}
            className="hg-grid-panel d-none d-lg-flex"
            onPointerMove={handlePointerMove}
            aria-hidden="true"
          >
            <div className="hg-grid-layer hg-grid-back" />
            <div className="hg-grid-layer hg-grid-mid" />
            <div className="hg-grid-layer hg-grid-front" />
            <div className="hg-grid-panel-brand">
              <BrandMark size={52} />
              <p
                className="mt-3 mb-0"
                style={{
                  fontFamily: 'var(--hg-font-display)',
                  fontSize: 'var(--hg-text-xl)',
                  letterSpacing: 'var(--hg-tracking-tight)',
                }}
              >
                Trusted hands, near you.
              </p>
              <p className="mb-0" style={{ color: 'var(--hg-primary-fg)', opacity: 0.8 }}>
                {brand.description}
              </p>
            </div>
          </section>
          <section className="hg-auth-panel flex-grow-1 d-flex justify-content-center">
            <div className="w-100">
              {/* The page chunks are lazy (eager JS budget); the skeleton
                  reserves the card's height so the chunk landing does not
                  reflow the panel (CLS, PR #9 — the panel is vertically
                  centered, so the small residual delta splits both ways). */}
              <Suspense fallback={<AuthPageSkeleton />}>
                <Outlet />
              </Suspense>
            </div>
          </section>
        </div>
      </main>
      <footer className="border-top">
        <div className="container-xxl py-3" style={{ color: 'var(--hg-fg-muted)' }}>
          {brand.name}. {brand.tagline}
        </div>
      </footer>
    </div>
  )
}


/**
 * Lazy-page placeholder (PR #9): the same card silhouette with shimmer
 * bars — reserves the height a form card occupies so the chunk landing
 * does not shift the layout (measured CLS 0.204 → under budget).
 */
function AuthPageSkeleton() {
  // ONE element (the eager budget is at its ceiling — the multi-bar JSX
  // tipped it 0.01 KB over): the form-shaped bars are CSS gradients.
  return (
    <div className="hg-auth-skeleton" aria-hidden="true" data-testid="auth-skeleton" />
  )
}
