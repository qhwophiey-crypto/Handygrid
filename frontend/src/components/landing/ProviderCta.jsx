/**
 * Aesop-style split section for providers: large breathing image, sparse
 * copy, one clear action. The image scales down toward 1 as it scrolls in.
 */
import { Link } from 'react-router'
import { useRef } from 'react'
import { ArrowRight } from '../common/LucideIcons.jsx'
import Check from './CheckIcon.jsx'
import { assetUrl } from '../../utils/assetUrl.js'
import { useReducedMotion, useScrollProgress } from '../../hooks/useMotion'
import Reveal from './Reveal.jsx'

const POINTS = [
  'Keep your calendar, services and prices in one place',
  'Get paid through escrow, with wallet and payout tracking',
  'Build a review history from completed, verified jobs',
]

export default function ProviderCta() {
  const mediaRef = useRef(null)
  const reduced = useReducedMotion()
  const progress = useScrollProgress(mediaRef, { disabled: reduced })
  const scale = reduced ? 1 : 1.12 - Math.min(1, Math.max(0, progress)) * 0.12

  return (
    <section className="ln-section" aria-labelledby="ln-provider-title">
      <div className="ln-wrap">
        <div className="ln-split">
          <div ref={mediaRef} className="ln-split__media">
            <img
              src={assetUrl('images/provider_opportunity_ghana_1794927093790.jpg')}
              alt="A Ghanaian service provider at work"
              width="1200"
              height="896"
              loading="lazy"
              decoding="async"
              style={{ transform: `scale(${scale})` }}
            />
          </div>
          <Reveal>
            <p className="ln-eyebrow">For providers</p>
            <h2 id="ln-provider-title" className="ln-title">
              Grow your trade across Takoradi, Sekondi and <em>Tarkwa</em>.
            </h2>
            <p className="ln-lede">
              Join a marketplace that brings the jobs to you and makes sure you get paid for every
              one of them.
            </p>
            <ul className="ln-split__list">
              {POINTS.map((point) => (
                <li key={point}>
                  <Check size={18} aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
            <p style={{ marginTop: '2rem', display: 'flex', flexWrap: 'wrap', gap: '0.8rem' }}>
              <Link to="/auth/register/provider" className="ln-btn">
                <span>Create a provider account</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <Link to="/for-providers" className="ln-btn ln-btn--ghost">
                Learn more
              </Link>
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
