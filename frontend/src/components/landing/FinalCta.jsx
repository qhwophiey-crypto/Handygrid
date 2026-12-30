/**
 * Closing call to action: navy panel with a slow conic sweep behind it.
 */
import { Link } from 'react-router'
import { ArrowRight } from '../common/LucideIcons.jsx'
import Reveal from './Reveal.jsx'

export default function FinalCta({ categoryCount = 0 }) {
  return (
    <section className="ln-section" aria-labelledby="ln-cta-title">
      <div className="ln-wrap">
        <Reveal className="ln-cta">
          <h2 id="ln-cta-title" className="ln-cta__title">
            Ready to get things <em>done</em>?
          </h2>
          <p className="ln-cta__text">
            {categoryCount > 0
              ? `Explore ${categoryCount} local trades or see how escrow-secured booking works from start to finish.`
              : 'Explore local trades or see how escrow-secured booking works from start to finish.'}
          </p>
          <div className="ln-cta__actions">
            <Link to="/services" className="ln-btn ln-btn--light">
              <span>Explore professionals</span>
              <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
            </Link>
            <Link to="/how-it-works" className="ln-btn ln-btn--ghost" style={{ '--ln-btn-fg': '#eaf1ff', borderColor: 'rgba(109,182,255,0.4)' }}>
              How it works
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
