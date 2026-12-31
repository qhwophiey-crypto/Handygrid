import { Suspense, useRef } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { ShieldCheck, Star } from '../components/common/LucideIcons.jsx'
import Icon from '../components/common/Icon'
import Check from '../components/landing/CheckIcon.jsx'
import { brand } from '../app/brand'
import BrandMark from '../components/BrandMark'
import ThemeToggle from '../components/ThemeToggle'
import { assetUrl } from '../utils/assetUrl.js'

/**
 * v7 auth shell: a navy brand panel (photo, promise, trust points) beside a
 * calm form column. Below 992px the panel gives way to a compact band and
 * the form fills the screen. The journey (Account → Verify → Ready) is drawn
 * above the form on the sign-up and verification routes, driven by the
 * pathname so the page components stay untouched.
 */

const JOURNEY = [
  { label: 'Account', paths: ['/auth/register'] },
  { label: 'Verify', paths: ['/auth/verify'] },
  { label: 'Ready', paths: ['/auth/status'] },
]

function journeyStage(pathname) {
  if (pathname.startsWith('/auth/status')) return 3
  if (pathname.startsWith('/auth/verify')) return 2
  if (pathname.startsWith('/auth/register')) return 1
  return 0
}

export default function AuthLayout() {
  const panelRef = useRef(null)
  const { pathname } = useLocation()
  const stage = journeyStage(pathname)

  /** Pointer tilt on the panel photo (skipped under reduced motion). */
  function handlePointerMove(event) {
    const node = panelRef.current
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const bounds = node.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    node.style.setProperty('--au-ry', `${(x * 6).toFixed(2)}deg`)
    node.style.setProperty('--au-rx', `${(-y * 6).toFixed(2)}deg`)
  }

  function handlePointerLeave() {
    const node = panelRef.current
    if (!node) return
    node.style.setProperty('--au-ry', '0deg')
    node.style.setProperty('--au-rx', '0deg')
  }

  return (
    <div className="hg-auth-shell au-shell">
      <a className="hg-skip-link" href="#main">
        Skip to main content
      </a>

      <aside className="au-panel" aria-hidden="true">
        <div className="ln-aurora">
          <i />
          <i />
          <i />
        </div>
        <div className="ln-grid-overlay" />

        <div className="au-panel__top">
          <span className="au-panel__brand">
            <BrandMark size={30} />
            {brand.name}
          </span>
          <h2 className="au-panel__title">
            Trusted hands, <em>near</em> you.
          </h2>
          <p className="au-panel__lede">
            {brand.description} Compare reviews, chat with your provider and pay only when the job
            is done.
          </p>

          <div className="au-panel__media" onPointerMove={handlePointerMove} onPointerLeave={handlePointerLeave}>
            <div ref={panelRef} className="au-panel__photo">
              <img
                src={assetUrl('images/hero_real_human_takoradi_1794929542762.jpg')}
                alt=""
                width="1200"
                height="896"
                loading="eager"
                decoding="async"
              />
            </div>
            <div className="au-panel__chip au-panel__chip--a">
              <ShieldCheck size={18} aria-hidden="true" />
              <div>
                <strong>Escrow-secured</strong>
                <span>funds released on approval</span>
              </div>
            </div>
            <div className="au-panel__chip au-panel__chip--b">
              <Star size={18} fill="currentColor" aria-hidden="true" />
              <div>
                <strong>Real job reviews</strong>
                <span>from customers near you</span>
              </div>
            </div>
          </div>
        </div>

        <ul className="au-panel__bottom au-panel__points">
          <li>
            <Check size={16} aria-hidden="true" />
            Identity-checked providers
          </li>
          <li>
            <Check size={16} aria-hidden="true" />
            On-time arrivals with live tracking
          </li>
          <li>
            <Check size={16} aria-hidden="true" />
            In-app messaging, card and Mobile Money
          </li>
        </ul>
      </aside>

      <div className="au-main">
        <header className="au-topbar">
          {/* Phones only: the side panel collapses into this band. */}
          <div className="au-band">
            <span className="au-band__brand">
              <BrandMark size={22} />
              {brand.name}
            </span>
            <p>
              Trusted hands, near you. {brand.description}
            </p>
          </div>
          <Link to="/" className="au-brand">
            <BrandMark size={28} />
            <span>{brand.name}</span>
          </Link>
          <div className="au-actions">
            <Link to="/" className="au-back">
              <Icon name="arrow-left" />
              <span>Back to home</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main id="main" tabIndex={-1} className="au-form-wrap">
          <div className="au-form-inner">
            {stage > 0 && (
              <Journey stage={stage} aria-label={`Sign-up progress: step ${stage} of 3`} />
            )}
            {/* The page chunks are lazy; the skeleton reserves the card's
                height so the chunk landing does not reflow the column. */}
            <Suspense fallback={<AuthPageSkeleton />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
        <footer className="au-foot">
          {brand.name}. {brand.tagline}
        </footer>
      </div>
    </div>
  )
}

/** Account → Verify → Ready, as dots joined by a line that fills in. */
function Journey({ stage, 'aria-label': label }) {
  return (
    <nav className="au-journey" aria-label={label}>
      <div className="au-journey__track" style={{ '--au-stage': stage }} aria-hidden="true">
        <div className="au-journey__line">
          <b />
        </div>
        {JOURNEY.map((step, index) => {
          const n = index + 1
          const state = n < stage ? 'is-done' : n === stage ? 'is-current' : ''
          return (
            <div key={step.label} className={`au-journey__step ${state}`}>
              <span className="au-dot">
                <span className="au-dot__num">{n}</span>
                <Check size={14} className="au-dot__check" />
              </span>
              <span>{step.label}</span>
            </div>
          )
        })}
      </div>
      <p className="visually-hidden">
        Step {stage} of 3: {JOURNEY[stage - 1].label}
      </p>
    </nav>
  )
}

/**
 * Lazy-page placeholder: reserves the height a form occupies so the chunk
 * landing does not shift the layout.
 */
function AuthPageSkeleton() {
  return <div className="hg-auth-skeleton" aria-hidden="true" data-testid="auth-skeleton" />
}
