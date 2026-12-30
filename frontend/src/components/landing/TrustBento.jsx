/**
 * Stripe-style bento grid with looped "live" UI moments: a booking that
 * walks through its statuses, a chat that types, stars that fill, and an
 * ID card that scans. Purely decorative; each mock is aria-hidden and the
 * tile copy carries the meaning.
 */
import { useEffect, useState } from 'react'
import { BadgeCheck, Lock, MessageSquare, ShieldCheck, Star } from '../common/LucideIcons.jsx'
import { useReducedMotion } from '../../hooks/useMotion'
import Reveal from './Reveal.jsx'

const STATUSES = ['Requested', 'Confirmed', 'In progress', 'Paid']

export default function TrustBento() {
  const reduced = useReducedMotion()
  const [step, setStep] = useState(1)

  useEffect(() => {
    if (reduced) return undefined
    const id = setInterval(() => setStep((s) => (s % 4) + 1), 1900)
    return () => clearInterval(id)
  }, [reduced])

  return (
    <section className="ln-section" aria-labelledby="ln-trust-title">
      <div className="ln-wrap">
        <Reveal>
          <p className="ln-eyebrow">Why HandyGrid</p>
          <h2 id="ln-trust-title" className="ln-title">
            Built so you can <em>trust</em> the person at your door.
          </h2>
          <p className="ln-lede">
            Every booking is checked, tracked and secured from end to end, so the only thing left
            to worry about is what to get done next.
          </p>
        </Reveal>

        <div className="ln-bento" style={{ marginTop: 'clamp(2rem, 5vw, 3.5rem)' }}>
          <Reveal className="ln-tile ln-tile--a ln-tile--navy">
            <span className="ln-tile__icon" style={{ background: 'rgba(75,163,255,0.18)', color: '#8cc4ff' }}>
              <Lock size={20} aria-hidden="true" />
            </span>
            <h3>Escrow-secured payments</h3>
            <p>
              Your money is held, not handed over. It reaches the provider only after you confirm
              the job is done to your standard.
            </p>
            <div className="ln-demo" style={{ '--ln-step': step }} aria-hidden="true">
              <div className="ln-demo__head">
                <span>Breaker panel repair · GH₵ 320</span>
                <span className="ln-demo__status">{STATUSES[step - 1]}</span>
              </div>
              <div className="ln-demo__bar">
                <b />
              </div>
              <div className="ln-demo__stops">
                {STATUSES.map((label, i) => (
                  <span key={label} className={i < step ? 'is-on' : undefined}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal className="ln-tile ln-tile--b" delay={80}>
            <span className="ln-tile__icon">
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <h3>Identity-checked providers</h3>
            <p>Every provider is verified before they can be booked or receive a payment.</p>
            <div className="ln-idcard" aria-hidden="true">
              <i />
              <div>
                <b>Kofi Mensah</b>
                <span>Electrician · Anaji, Takoradi · ID verified</span>
              </div>
            </div>
          </Reveal>

          <Reveal className="ln-tile ln-tile--c" delay={0}>
            <span className="ln-tile__icon">
              <BadgeCheck size={20} aria-hidden="true" />
            </span>
            <h3>Reviews from real jobs</h3>
            <p>Ratings are tied to completed bookings, so feedback reflects work that happened.</p>
            <div className="ln-stars-lg" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} size={22} fill="currentColor" style={{ '--i': i }} />
              ))}
            </div>
          </Reveal>

          <Reveal className="ln-tile ln-tile--d" delay={80}>
            <span className="ln-tile__icon">
              <MessageSquare size={20} aria-hidden="true" />
            </span>
            <h3>Chat in the app</h3>
            <p>Agree on details, share photos and ask questions without giving out your number.</p>
            <div className="ln-chat" aria-hidden="true">
              <div className="ln-chat__bubble">Can you come before 2pm tomorrow?</div>
              <div className="ln-chat__bubble ln-chat__bubble--typing">Yes, 1:30 works •••</div>
              <div className="ln-chat__bubble ln-chat__bubble--out">Perfect, see you then.</div>
            </div>
          </Reveal>

          <Reveal className="ln-tile ln-tile--e" delay={160}>
            <span className="ln-tile__icon">
              <Lock size={20} aria-hidden="true" />
            </span>
            <h3>Refunds when it counts</h3>
            <p>If a provider cancels or a job is disputed, the escrow is returned to you.</p>
            <p style={{ marginTop: 'auto', paddingTop: '1.2rem', fontWeight: 600, color: 'var(--hg-fg)' }}>
              Card and Mobile Money supported
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
