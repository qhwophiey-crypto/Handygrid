import { Link } from 'react-router'
import usePageMeta from '../../hooks/usePageMeta'
import { useReducedMotion } from '../../hooks/useMotion'
import Reveal from '../../components/landing/Reveal'
import FaqAccordion from '../../components/how-it-works/FaqAccordion'
import JourneyPath from '../../components/how-it-works/JourneyPath'
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Lock,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Star,
  UserCheck,
} from '../../components/common/LucideIcons.jsx'

const ESCROW_STAGES = [
  {
    title: 'You book',
    text: 'Choose a service, date, and provider.',
    Icon: CalendarCheck,
  },
  {
    title: 'Funds held',
    text: 'Your payment is held securely in escrow.',
    Icon: Lock,
  },
  {
    title: 'You approve',
    text: 'Confirm the job meets the service checklist.',
    Icon: CheckCircle2,
  },
  {
    title: 'Provider paid',
    text: 'Escrow releases payment after your approval.',
    Icon: ShieldCheck,
  },
]

const PAYMENT_METHODS = ['MTN MoMo', 'Telecel Cash', 'Debit or credit card']

const GUARANTEE_POINTS = [
  'Unique dispatch reference for every booking',
  'Arrival window updates and booking tracking',
  '30-day workmanship follow-up support',
]

const TRUST_CHECKS = [
  {
    title: 'Identity check',
    text: 'Every applicant completes Ghana Card identity verification.',
    Icon: UserCheck,
  },
  {
    title: 'Trade credentials',
    text: 'Trade and professional credentials are reviewed before approval.',
    Icon: ClipboardList,
  },
  {
    title: 'Local references',
    text: 'Our Takoradi vetting team screens local references before listing.',
    Icon: MapPin,
  },
  {
    title: 'Real customer reviews',
    text: 'Ratings and reviews come from completed jobs, so you can compare real experiences.',
    Icon: Star,
  },
]

const FAQS = [
  {
    id: 'verification',
    question: 'How are professionals verified in Takoradi?',
    answer:
      'Every applicant completes Ghana Card identity verification, trade credential checks, and local reference screening with our Takoradi vetting team before appearing on the marketplace.',
  },
  {
    id: 'escrow',
    question: 'How does Mobile Money escrow work?',
    answer:
      'When you book via MTN MoMo, Telecel Cash, or card, payment is safeguarded until the specialist completes your requested service checklist.',
  },
  {
    id: 'areas',
    question: 'Which areas around Takoradi are covered?',
    answer:
      'We serve Beach Road, Chapel Hill, Windy Ridge, Anaji, Airport Ridge, Fijai, Effiakuma, Kwesimintsim, Market Circle, Kojokrom, Sekondi, and Tarkwa.',
  },
  {
    id: 'booking-types',
    question: 'Can I book instantly or request a time?',
    answer:
      'Yes. Some services support instant booking for eligible time slots, while others send a booking request that the provider confirms before the appointment is locked in.',
  },
  {
    id: 'after-booking',
    question: 'How do I stay in touch after booking?',
    answer:
      'You can message your provider in the app, receive booking and arrival updates, and follow the job through to completion before approving payment.',
  },
]

export default function HowItWorksPage() {
  const reducedMotion = useReducedMotion()

  usePageMeta({
    title: 'How HANDY GRID Works in Takoradi',
    description:
      'Learn how to find verified local professionals, compare profiles, and book securely with Mobile Money escrow on HANDY GRID.',
  })

  const handleEscrowClick = (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    const target = document.getElementById('escrow')
    if (!target) return
    event.preventDefault()
    window.history.pushState(null, '', '#escrow')
    target.focus({ preventScroll: true })
    target.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  return (
    <main id="main" className="hiw-page">
      <section className="hiw-hero" aria-labelledby="hiw-hero-title">
        <div className="ln-wrap hiw-hero__inner">
          <Reveal className="hiw-hero__copy">
            <p className="ln-eyebrow">Booking and escrow guide</p>
            <h1 id="hiw-hero-title" className="hiw-hero__title">
              How HANDY GRID Works in Takoradi
            </h1>
            <p className="hiw-hero__lede">
              From finding the right trade to approving the finished job, here is how booking
              works on HANDY GRID. Payments stay protected until you are happy with the work.
            </p>
            <div className="hiw-hero__actions">
              <Link to="/services" className="ln-btn">
                <span>Find a service</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <a href="#escrow" className="ln-btn ln-btn--ghost" onClick={handleEscrowClick}>
                How escrow works
              </a>
            </div>
            <ul className="hiw-trust-chips">
              <li>
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Escrow-protected payments</span>
              </li>
              <li>
                <BadgeCheck size={15} aria-hidden="true" />
                <span>Verified local providers</span>
              </li>
              <li>
                <MessageSquareText size={15} aria-hidden="true" />
                <span>In-app chat and tracking</span>
              </li>
            </ul>
          </Reveal>

          <div className="hiw-hero__art" aria-hidden="true">
            <span className="hiw-hero__orb hiw-hero__orb--one" />
            <span className="hiw-hero__orb hiw-hero__orb--two" />
            <span className="hiw-hero__ring" />
            <div className="hiw-hero__shield">
              <ShieldCheck size={36} />
            </div>
            <div className="hiw-hero__float hiw-hero__float--top">
              <Lock size={15} />
              <span>Escrow protected</span>
            </div>
            <div className="hiw-hero__float hiw-hero__float--bottom">
              <BadgeCheck size={15} />
              <span>Verified professionals</span>
            </div>
          </div>
        </div>
        <div className="hiw-scroll-cue" aria-hidden="true">
          <span>Scroll</span>
          <i />
        </div>
      </section>

      <JourneyPath />

      <section
        id="escrow"
        className="hiw-section hiw-escrow"
        aria-labelledby="hiw-escrow-title"
        tabIndex={-1}
      >
        <div className="ln-wrap">
          <Reveal className="hiw-escrow__panel">
            <div className="hiw-escrow__head">
              <p className="ln-eyebrow">Protected Booking Guarantee</p>
              <h2 id="hiw-escrow-title" className="hiw-section-title">
                Your money moves only when you approve the work
              </h2>
              <p className="hiw-section-lede">
                Every booking confirmed on HANDY GRID is backed by escrow protection. Here is
                how your payment moves from booking to sign-off.
              </p>
            </div>

            <ol className="hiw-escrow__flow">
              {ESCROW_STAGES.map((stage, index) => {
                const Icon = stage.Icon
                return (
                  <li key={stage.title} className="hiw-escrow__stage">
                    <span className="hiw-escrow__step" aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className="hiw-escrow__icon" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <h3 className="hiw-escrow__stage-title">{stage.title}</h3>
                    <p>{stage.text}</p>
                  </li>
                )
              })}
            </ol>

            <div className="hiw-escrow__bottom">
              <div className="hiw-escrow__methods">
                <p className="hiw-escrow__label">Pay your way</p>
                <ul className="hiw-pay-methods">
                  {PAYMENT_METHODS.map((method) => (
                    <li key={method}>{method}</li>
                  ))}
                </ul>
              </div>
              <ul className="hiw-guarantees">
                {GUARANTEE_POINTS.map((point) => (
                  <li key={point}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="trust" className="hiw-section hiw-trust" aria-labelledby="hiw-trust-title">
        <div className="ln-wrap">
          <Reveal className="hiw-trust__head">
            <p className="ln-eyebrow">Verified local professionals</p>
            <h2 id="hiw-trust-title" className="hiw-section-title">
              Every provider is checked before they can be booked
            </h2>
            <p className="hiw-section-lede">
              We vet applicants before they appear on the marketplace, then keep quality visible
              through real reviews.
            </p>
          </Reveal>

          <div className="hiw-trust__grid">
            {TRUST_CHECKS.map((item, index) => {
              const Icon = item.Icon
              return (
                <Reveal key={item.title} delay={index * 70} className="hiw-trust__card">
                  <span className="hiw-trust__icon" aria-hidden="true">
                    <Icon size={22} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </Reveal>
              )
            })}
          </div>

          <Reveal className="hiw-trust__note">
            <ShieldCheck size={20} aria-hidden="true" />
            <p>If a provider cancels or a job is disputed, your escrow is returned.</p>
          </Reveal>
        </div>
      </section>

      <section id="faq" className="hiw-section hiw-faq-section" aria-labelledby="hiw-faq-title">
        <div className="ln-wrap hiw-faq__layout">
          <Reveal className="hiw-faq__intro">
            <p className="ln-eyebrow">Questions, answered</p>
            <h2 id="hiw-faq-title" className="hiw-section-title">
              Frequently asked questions
            </h2>
            <p className="hiw-section-lede">
              Short answers to the things customers ask before booking.
            </p>
          </Reveal>
          <FaqAccordion items={FAQS} defaultOpenIndex={0} />
        </div>
      </section>

      <section className="hiw-section hiw-cta-section" aria-labelledby="hiw-cta-title">
        <div className="ln-wrap">
          <Reveal className="hiw-cta">
            <div className="hiw-cta__copy">
              <p className="ln-eyebrow">Ready when you are</p>
              <h2 id="hiw-cta-title" className="hiw-cta__title">
                Find the right local professional for your next job.
              </h2>
              <p className="hiw-cta__text">
                Compare services, check real reviews, and book with escrow protection from start
                to finish.
              </p>
            </div>
            <div className="hiw-cta__actions">
              <Link to="/services" className="ln-btn ln-btn--light">
                <span>Browse services</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <Link to="/auth/register" className="ln-btn ln-btn--ghost hiw-cta__ghost">
                Create an account
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  )
}
