/**
 * v7 hero: Apple-style entrance choreography, scroll parallax on the photo
 * stack, and an Airbnb-style segmented search pill. Keeps the public
 * contract of the previous hero: ids `hero-service-input` /
 * `hero-location-select`, form label "Search local services", and an h1
 * whose accessible name starts with "Find Trusted".
 */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, MapPin, Search, ShieldCheck } from '../common/LucideIcons.jsx'
import Check from './CheckIcon.jsx'
import { GHANA_LOCALITIES } from '../../data/marketplaceData.js'
import { assetUrl } from '../../utils/assetUrl.js'
import { useReducedMotion, useScrollProgress } from '../../hooks/useMotion'

const LINES = [
  ['Find ', 'Trusted'],
  ['Professionals.'],
  ['Get Things Done.'],
]

export default function LandingHero({
  searchQuery,
  selectedLocation,
  onSearchQueryChange,
  onLocationChange,
  onSubmitSearch,
  searchInputRef,
}) {
  const heroRef = useRef(null)
  const stackRef = useRef(null)
  const textRef = useRef(null)
  const [ready, setReady] = useState(false)
  const reduced = useReducedMotion()
  const progress = useScrollProgress(heroRef, { disabled: reduced, fromTop: true })

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  // Parallax: the photo stack drifts up and tilts, the copy stays calmer.
  const p = Math.min(1, progress * 1.6)
  const stackStyle = reduced
    ? undefined
    : {
        transform: `translate3d(0, ${-p * 60}px, 0) rotateY(${p * -6}deg) rotateX(${p * 4}deg)`,
        opacity: 1 - p * 0.35,
      }
  const textStyle = reduced
    ? undefined
    : { transform: `translate3d(0, ${p * 26}px, 0)`, opacity: 1 - p * 0.55 }

  return (
    <section ref={heroRef} className={`ln-hero${ready ? ' is-ready' : ''}`} aria-labelledby="ln-hero-title">
      <div className="ln-aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="ln-grid-overlay" aria-hidden="true" />

      <div className="ln-wrap">
        <div className="ln-hero__inner">
          <div ref={textRef} style={textStyle}>
            <p className="ln-hero__pill">
              <span className="ln-dot" aria-hidden="true" />
              Verified pros in Takoradi, Sekondi, Tarkwa &amp; beyond
            </p>

            <h1
              id="ln-hero-title"
              className="ln-hero__title"
              aria-label="Find Trusted Professionals. Get Things Done."
            >
              {LINES.map((parts, i) => (
                <span key={i} className="ln-line" style={{ '--ln-delay': `${120 + i * 130}ms` }}>
                  <span>
                    {parts.map((part, j) =>
                      part === 'Trusted' ? <em key={j}>{part}</em> : <span key={j}>{part}</span>,
                    )}
                  </span>
                </span>
              ))}
            </h1>

            <p className="ln-hero__lede">
              From everyday home repairs to professional services, HANDY GRID connects you with
              reliable, approved experts around you. Compare reviews, chat directly with providers,
              and pay securely when the job is done.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                onSubmitSearch()
              }}
              aria-label="Search local services"
              className="ln-search"
            >
              <div className="ln-search__seg">
                <label htmlFor="hero-service-input" className="ln-search__label">
                  Service
                </label>
                <div className="ln-search__field">
                  <Search size={16} aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    id="hero-service-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange(e.target.value)}
                    placeholder="Plumbing, electrical, barber..."
                    className="ln-search__input"
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="ln-search__seg">
                <label htmlFor="hero-location-select" className="ln-search__label">
                  Location
                </label>
                <div className="ln-search__field">
                  <MapPin size={16} aria-hidden="true" />
                  <select
                    id="hero-location-select"
                    value={selectedLocation}
                    onChange={(e) => onLocationChange(e.target.value)}
                    className="ln-search__select"
                  >
                    {GHANA_LOCALITIES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button type="submit" className="ln-btn ln-btn--sky ln-search__submit">
                <Search size={18} aria-hidden="true" />
                <span>Search</span>
              </button>
            </form>

            <div className="ln-hero__actions">
              <Link to="/services" className="ln-btn ln-btn--light">
                <span>Browse services</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <Link to="/how-it-works" className="ln-btn ln-btn--ghost" style={{ '--ln-btn-fg': '#eaf1ff', borderColor: 'rgba(109,182,255,0.35)' }}>
                How it works
              </Link>
            </div>

            <p className="ln-hero__note">
              <Check size={14} aria-hidden="true" />
              Escrow-secured payments. Money moves only when you approve the job.
            </p>
          </div>

          <div ref={stackRef} className="ln-stack" style={stackStyle} aria-hidden="true">
            <figure className="ln-card ln-card--main">
              <img
                src={assetUrl('images/hero_real_human_takoradi_1794929542762.jpg')}
                alt=""
                width="1200"
                height="896"
                fetchPriority="high"
                decoding="async"
              />
            </figure>
            <figure className="ln-card ln-card--plumber">
              <img
                src={assetUrl('images/provider_plumber_ghana_1794927092592.jpg')}
                alt=""
                width="1024"
              height="1024"
                loading="lazy"
                decoding="async"
              />
            </figure>
            <figure className="ln-card ln-card--stylist">
              <img
                src={assetUrl('images/provider_stylist_clean_1794928919648.jpg')}
                alt=""
                width="1024"
              height="1024"
                loading="lazy"
                decoding="async"
              />
            </figure>

            <div className="ln-chip ln-chip--escrow">
              <span className="ln-chip__icon">
                <ShieldCheck size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>Escrow-secured</strong>
                <span>funds released on approval</span>
              </div>
            </div>
            <div className="ln-chip ln-chip--review">
              <div>
                <span className="ln-stars" aria-hidden="true">
                  ★★★★★
                </span>
                <strong>Real job reviews</strong>
                <span>from customers near you</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <a href="#ln-categories" className="ln-scroll-cue">
        <span>Scroll</span>
        <i aria-hidden="true" />
      </a>
    </section>
  )
}
