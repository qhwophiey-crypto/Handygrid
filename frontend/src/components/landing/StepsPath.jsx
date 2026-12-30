/**
 * "How it works" as a Duolingo-style path: a rail that fills with scroll,
 * nodes that flip to check-marks as each step is passed, and the current
 * step's card lifting forward. Apple-style scroll-linked progression,
 * implemented with one rAF-measured progress value.
 */
import { useRef } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Star } from '../common/LucideIcons.jsx'
import Check from './CheckIcon.jsx'
import { useReducedMotion, useScrollProgress } from '../../hooks/useMotion'
import Reveal from './Reveal.jsx'

export const STEPS = [
  {
    title: 'Search and compare',
    text: 'Browse vetted professionals by trade and neighbourhood. Read reviews from real jobs and compare prices before you commit.',
    meta: 'Takes about a minute',
    Icon: Star,
  },
  {
    title: 'Book and pay into escrow',
    text: 'Pick a time that suits you. Your payment is held securely and only released when you approve the completed work.',
    meta: 'Card or Mobile Money',
    Icon: Star,
  },
  {
    title: 'Chat and track the job',
    text: 'Message your provider in-app, follow their arrival live, and confirm the job when it is done to release the funds.',
    meta: 'Live tracking included',
    Icon: Star,
  },
]

export default function StepsPath() {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  const progress = useScrollProgress(ref, { disabled: reduced })
  // Bias so the last node completes just before the section scrolls out.
  const p = reduced ? 1 : Math.min(1, Math.max(0, (progress - 0.08) / 0.72))
  const done = Math.min(STEPS.length, Math.floor(p * (STEPS.length + 0.999)))
  const active = Math.min(STEPS.length - 1, done)

  return (
    <section ref={ref} className="ln-section" aria-labelledby="ln-steps-title">
      <div className="ln-wrap">
        <div className="ln-steps__grid">
          <div className="ln-steps__sticky">
            <Reveal>
              <p className="ln-eyebrow">How it works</p>
              <h2 id="ln-steps-title" className="ln-title">
                Book a pro in <em>three</em> simple steps.
              </h2>
              <p className="ln-lede">
                No phone tag, no cash handovers. Everything from the first search to the final
                approval happens in one place.
              </p>
              <div className="ln-steps__progress" style={{ '--ln-p': p }} aria-hidden="true">
                <span>
                  {done} of {STEPS.length}
                </span>
                <i>
                  <b />
                </i>
              </div>
              <p style={{ marginTop: '1.6rem' }}>
                <Link to="/how-it-works" className="ln-btn ln-btn--ghost">
                  <span>See the full journey</span>
                  <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
                </Link>
              </p>
            </Reveal>
          </div>

          <ol className="ln-path" style={{ '--ln-p': p }}>
            <div className="ln-path__rail" aria-hidden="true">
              <i />
              <b />
            </div>
            {STEPS.map((step, i) => {
              const state = i < done ? 'is-done' : i === active ? 'is-active' : ''
              return (
                <li key={step.title} className={`ln-step ${state}`}>
                  <span className="ln-step__node" aria-hidden="true">
                    <span className="ln-step__num">{i + 1}</span>
                    <Check size={16} className="ln-step__check" />
                  </span>
                  <Reveal delay={i * 90}>
                    <div className="ln-step__card">
                      <h3>{step.title}</h3>
                      <p>{step.text}</p>
                      <span className="ln-step__meta">
                        <step.Icon size={14} aria-hidden="true" />
                        {step.meta}
                      </span>
                    </div>
                  </Reveal>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
