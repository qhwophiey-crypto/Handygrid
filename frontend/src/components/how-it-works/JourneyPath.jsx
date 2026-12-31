import { useRef } from 'react'
import { CalendarCheck, MessageSquareText, Search, UserCheck } from '../common/LucideIcons.jsx'
import CheckIcon from '../landing/CheckIcon.jsx'
import { useReducedMotion, useScrollProgress } from '../../hooks/useMotion'
import Reveal from '../landing/Reveal.jsx'

export const JOURNEY_STEPS = [
  {
    number: '01',
    title: 'Find a service',
    description:
      'Search by trade and locality, compare instant booking with booking requests, and see clear prices before you choose.',
    meta: 'Search by trade and area',
    Icon: Search,
  },
  {
    number: '02',
    title: 'Choose a professional',
    description:
      'Review real provider profiles, service checklists, credentials, and verified reviews from completed jobs.',
    meta: 'Real profiles and reviews',
    Icon: UserCheck,
  },
  {
    number: '03',
    title: 'Book and pay into escrow',
    description:
      'Pick a date that suits you and pay through MTN MoMo, Telecel Cash, or card. Your payment is held securely until the work is approved.',
    meta: 'Mobile Money or card',
    Icon: CalendarCheck,
  },
  {
    number: '04',
    title: 'Chat, track, and approve',
    description:
      'Message your provider in-app, follow the job, and confirm completion so the funds are released. If something goes wrong, support is there to help.',
    meta: 'Live tracking and support',
    Icon: MessageSquareText,
  },
]

export default function JourneyPath() {
  const ref = useRef(null)
  const reduced = useReducedMotion()
  const progress = useScrollProgress(ref, { disabled: reduced })
  const p = reduced ? 1 : Math.min(1, Math.max(0, (progress - 0.08) / 0.72))
  const done = Math.min(
    JOURNEY_STEPS.length,
    Math.floor(p * (JOURNEY_STEPS.length + 0.999)),
  )
  const active = Math.min(JOURNEY_STEPS.length - 1, done)

  return (
    <section
      ref={ref}
      id="hiw-journey"
      className="hiw-section hiw-journey"
      aria-labelledby="hiw-journey-title"
      style={{ '--hiw-p': p }}
    >
      <div className="ln-wrap">
        <div className="hiw-journey__grid">
          <div className="hiw-journey__sticky">
            <Reveal>
              <p className="ln-eyebrow">The customer journey</p>
              <h2 id="hiw-journey-title" className="hiw-section-title">
                From search to sign-off in four clear steps
              </h2>
              <p className="hiw-section-lede">
                Each step is designed to keep you informed, in control, and protected.
              </p>
              <div
                className="hiw-journey__progress"
                style={{ '--hiw-p': p }}
                aria-hidden="true"
              >
                <span>
                  {done} of {JOURNEY_STEPS.length}
                </span>
                <i>
                  <b />
                </i>
              </div>
            </Reveal>
          </div>

          <div className="hiw-path-wrap">
            <div className="hiw-path__rail" aria-hidden="true">
              <i />
              <b />
            </div>
            <ol className="hiw-path">
              {JOURNEY_STEPS.map((step, index) => {
                const state = index < done ? 'is-done' : index === active ? 'is-active' : ''
                const Icon = step.Icon
                return (
                  <li key={step.title} className={`hiw-step${state ? ` ${state}` : ''}`}>
                    <span className="hiw-step__node" aria-hidden="true">
                      <span className="hiw-step__num">{index + 1}</span>
                      <CheckIcon size={16} className="hiw-step__check" />
                    </span>
                    <Reveal delay={index * 90}>
                      <div className="hiw-step__card">
                        <span className="hiw-step__eyebrow">Step {step.number}</span>
                        <h3>{step.title}</h3>
                        <p>{step.description}</p>
                        <span className="hiw-step__meta">
                          <Icon size={14} aria-hidden="true" />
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
      </div>
    </section>
  )
}
