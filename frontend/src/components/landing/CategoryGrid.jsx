/**
 * Category tiles fed by the live catalog API. Muji-minimal cards with a
 * Linear-style pointer spotlight and staggered reveal.
 */
import { useRef } from 'react'
import { Link } from 'react-router'
import { ArrowRight } from '../common/LucideIcons.jsx'
import Icon from '../common/Icon'
import { useSpotlight } from '../../hooks/useMotion'
import Reveal from './Reveal.jsx'

function Tile({ category, delay }) {
  const ref = useRef(null)
  useSpotlight(ref)
  const slug = category.slug || category.id

  return (
    <Reveal delay={delay}>
      <Link
        ref={ref}
        to={`/services?category=${encodeURIComponent(slug)}`}
        className="ln-cat"
      >
        <span className="ln-cat__icon" aria-hidden="true">
          <Icon name={category.icon || 'briefcase'} />
        </span>
        <span className="ln-cat__go" aria-hidden="true">
          <ArrowRight size={18} />
        </span>
        <span className="ln-cat__name">{category.name}</span>
        {category.description && <span className="ln-cat__desc">{category.description}</span>}
        <span className="visually-hidden">Explore {category.name}</span>
      </Link>
    </Reveal>
  )
}

export default function CategoryGrid({ categories, status, error, onRetry }) {
  return (
    <section id="ln-categories" className="ln-section" aria-labelledby="ln-cats-title">
      <div className="ln-wrap">
        <div className="ln-cats__head">
          <Reveal>
            <p className="ln-eyebrow">Services</p>
            <h2 id="ln-cats-title" className="ln-title">
              Every trade, from <em>one</em> place.
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <Link to="/services" className="ln-btn ln-btn--ghost">
              <span>Browse all services</span>
              <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
            </Link>
          </Reveal>
        </div>

        {status === 'loading' && (
          <div className="ln-cats" role="status" aria-busy="true" aria-label="Loading categories">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="ln-skel" />
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="ln-tile" role="alert">
            <h3>We could not load categories</h3>
            <p>{error?.message || 'Categories could not be loaded.'}</p>
            <p style={{ marginTop: '1rem' }}>
              <button type="button" className="ln-btn" onClick={onRetry}>
                Try again
              </button>
            </p>
          </div>
        )}

        {status === 'ready' && categories.length === 0 && (
          <div className="ln-tile">
            <h3>No categories yet</h3>
            <p>Service categories will appear here once they are published.</p>
          </div>
        )}

        {status === 'ready' && categories.length > 0 && (
          <div className="ln-cats">
            {categories.map((category, i) => (
              <Tile key={category.slug || category.id} category={category} delay={(i % 4) * 70} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
