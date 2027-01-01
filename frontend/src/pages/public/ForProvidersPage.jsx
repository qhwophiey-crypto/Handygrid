import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import usePageMeta from '../../hooks/usePageMeta'
import { useReducedMotion, useScrollProgress } from '../../hooks/useMotion'
import Reveal from '../../components/landing/Reveal'
import { ResilientImage } from '../../components/common/ResilientImage.jsx'
import { assetUrl } from '../../utils/assetUrl.js'
import ProviderFaq from '../../components/for-providers/ProviderFaq'
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  Lock,
  MessageSquareText,
  Search,
  ShieldCheck,
  Star,
  UserCheck,
} from '../../components/common/LucideIcons.jsx'

const BENEFITS = [
  {
    title: 'Get discovered by nearby customers',
    description:
      'Your verified profile, services, prices, and reviews appear to customers searching across Sekondi-Takoradi.',
    Icon: Search,
  },
  {
    title: 'Manage your work in one place',
    description:
      'Keep your calendar, services, and prices in one place, and message customers in-app.',
    Icon: CalendarCheck,
  },
  {
    title: 'Get paid through escrow',
    description:
      'Payments are held securely and released after the customer approves completed work, with wallet and payout tracking.',
    Icon: Lock,
  },
  {
    title: 'Build lasting trust',
    description:
      'Grow a review history from completed, verified jobs and show customers your verified credentials.',
    Icon: Star,
  },
]

const STEPS = [
  {
    title: 'Create your provider account',
    description:
      'Register as a provider and tell us which trades you offer across Sekondi-Takoradi.',
    Icon: UserCheck,
  },
  {
    title: 'Complete your profile and verification',
    description:
      'Add your display name, headline, experience, services, and submit your Ghana Card, trade credentials, and local references for vetting.',
    Icon: ClipboardList,
  },
  {
    title: 'Get approved and publish your services',
    description:
      'Once our Takoradi vetting team approves your profile, publish your services, prices, and availability.',
    Icon: BadgeCheck,
  },
  {
    title: 'Receive bookings and get paid',
    description:
      'Respond to instant bookings or customer requests, message customers in-app, and receive escrow-protected payouts after completed work.',
    Icon: CalendarCheck,
  },
]

const TOOLS = [
  {
    title: 'Services and prices',
    description:
      'List the services you offer, describe what is included, and set clear prices or quote-based work.',
    Icon: ClipboardList,
  },
  {
    title: 'Availability',
    description:
      'Set when you can work so customers can book eligible time slots or send a request.',
    Icon: CalendarClock,
  },
  {
    title: 'Bookings and messages',
    description:
      'Manage booking requests, message customers in-app, and keep track of job status and arrival updates.',
    Icon: MessageSquareText,
  },
  {
    title: 'Wallet, payouts, and reviews',
    description:
      'Track escrow payments, manage payouts to Mobile Money or bank, and build reviews from completed jobs.',
    Icon: ShieldCheck,
  },
]

const FAQS = [
  {
    id: 'cost',
    question: 'What does it cost to join HANDY GRID?',
    answer: 'There are zero subscription fees. You pay only on completed bookings.',
  },
  {
    id: 'verification',
    question: 'How are providers verified?',
    answer:
      'Every applicant completes Ghana Card identity verification, trade credential checks, and local reference screening with our Takoradi vetting team before appearing on the marketplace.',
  },
  {
    id: 'payouts',
    question: 'How and when do I get paid?',
    answer:
      'Customer payments are held in escrow and released after the customer approves completed work. Payouts go directly to your MTN MoMo or bank account, and you can track wallet activity in your dashboard.',
  },
  {
    id: 'pricing',
    question: 'Who decides my prices?',
    answer:
      'You set your own prices for the services you list, whether fixed prices or quote-based work.',
  },
  {
    id: 'areas',
    question: 'Which areas can I serve?',
    answer:
      'HANDY GRID serves Sekondi-Takoradi and nearby towns including Takoradi, Sekondi, Anaji, Effiakuma, Kwesimintsim, and Tarkwa. Set your locality and availability to match where you work.',
  },
]

export default function ForProvidersPage() {
  usePageMeta({
    title: 'For Providers: Grow Your Trade Across Takoradi, Sekondi & Tarkwa',
    description:
      'Receive verified customer bookings, build a trusted reputation, and get paid promptly via Mobile Money or bank transfer on HANDY GRID.',
  })

  const { hash, key } = useLocation()
  const reduced = useReducedMotion()
  const heroRef = useRef(null)
  const reducedRef = useRef(reduced)
  const heroProgress = useScrollProgress(heroRef, { disabled: reduced, fromTop: true })
  const heroP = Math.min(1, Math.max(0, heroProgress))
  const heroPhotoStyle = reduced
    ? undefined
    : { transform: `translate3d(0, ${Math.round(heroP * 26)}px, 0) scale(${1 + heroP * 0.04})` }

  useEffect(() => {
    reducedRef.current = reduced
  }, [reduced])

  useEffect(() => {
    if (!hash) return
    let id
    try {
      id = decodeURIComponent(hash.slice(1))
    } catch {
      return
    }
    const target = document.getElementById(id)
    if (!target) return
    target.focus({ preventScroll: true })
    target.scrollIntoView({
      behavior: reducedRef.current ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [hash, key])

  return (
    <main id="main" className="fp-page">
      <section className="fp-hero" aria-labelledby="fp-hero-title">
        <div className="ln-wrap fp-hero__inner">
          <Reveal className="fp-hero__copy">
            <p className="ln-eyebrow">For Skilled Artisans &amp; Specialists</p>
            <h1 id="fp-hero-title" className="fp-hero__title">
              Grow Your Trade Across Takoradi, Sekondi &amp; Tarkwa
            </h1>
            <p className="fp-hero__lede">
              Receive verified customer bookings, build a trusted reputation, and get paid
              promptly via Mobile Money or bank transfer.
            </p>
            <div className="fp-hero__actions">
              <Link to="/auth/register/provider" className="ln-btn">
                <span>Create a provider account</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <Link to="/auth/login" className="ln-btn ln-btn--ghost">
                Sign in
              </Link>
            </div>
            <ul className="fp-hero__chips" aria-label="Provider benefits">
              <li>Keep your own schedule</li>
              <li>Escrow-secured payments</li>
              <li>Build verified reviews</li>
            </ul>
          </Reveal>

          <div className="fp-hero__media" ref={heroRef}>
            <div className="fp-hero__photo" style={heroPhotoStyle}>
              <ResilientImage
                src={assetUrl('images/provider_opportunity_ghana_1794927093790.jpg')}
                alt="A Ghanaian service provider at work"
                initials="HG"
                className="fp-hero__img"
              />
            </div>
            <div className="fp-hero__caption">
              <BadgeCheck size={18} aria-hidden="true" />
              <span>For local professionals across Sekondi-Takoradi</span>
            </div>
          </div>
        </div>
      </section>

      <section id="why" className="fp-section fp-why" aria-labelledby="fp-why-title">
        <div className="ln-wrap fp-why__grid">
          <Reveal className="fp-why__copy">
            <p className="ln-eyebrow">Why join HANDY GRID</p>
            <h2 id="fp-why-title" className="fp-section-title">
              Built to help local professionals get found and get paid.
            </h2>
            <p className="fp-section-lede">
              HANDY GRID brings customers who are ready to book, gives you a verified profile that
              shows your standards, and keeps payments protected from booking to sign-off.
            </p>
          </Reveal>

          <div className="fp-benefits">
            {BENEFITS.map((benefit, index) => {
              const Icon = benefit.Icon
              return (
                <Reveal key={benefit.title} delay={index * 70} className="fp-benefit-wrap">
                  <article className="fp-benefit">
                    <span className="fp-benefit__icon" aria-hidden="true">
                      <Icon size={22} />
                    </span>
                    <h3>{benefit.title}</h3>
                    <p>{benefit.description}</p>
                  </article>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      <section
        id="approval"
        className="fp-section fp-approval"
        aria-labelledby="fp-approval-title"
        tabIndex={-1}
      >
        <div className="ln-wrap">
          <Reveal className="fp-section__head">
            <p className="ln-eyebrow">Approval process</p>
            <h2 id="fp-approval-title" className="fp-section-title">
              How to become a verified provider
            </h2>
            <p className="fp-section-lede">
              Every provider is reviewed before appearing on the marketplace, so customers can
              book with confidence.
            </p>
          </Reveal>

          <ol className="fp-steps">
            {STEPS.map((step, index) => {
              const Icon = step.Icon
              const number = String(index + 1).padStart(2, '0')
              return (
                <Reveal key={step.title} as="li" delay={index * 70} className="fp-step-wrap">
                  <article className="fp-step">
                    <div className="fp-step__top">
                      <span className="fp-step__number" aria-hidden="true">
                        {number}
                      </span>
                      <span className="fp-step__icon" aria-hidden="true">
                        <Icon size={22} />
                      </span>
                    </div>
                    <span className="fp-step__eyebrow">Step {number}</span>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </article>
                </Reveal>
              )
            })}
          </ol>
        </div>
      </section>

      <section
        id="workspace"
        className="fp-section fp-workspace"
        aria-labelledby="fp-workspace-title"
      >
        <div className="ln-wrap">
          <Reveal className="fp-section__head">
            <p className="ln-eyebrow">Your provider workspace</p>
            <h2 id="fp-workspace-title" className="fp-section-title">
              Everything you need to run your trade in one place.
            </h2>
            <p className="fp-section-lede">
              From the first enquiry to payout, your services, schedule, bookings, messages, and
              reviews stay together.
            </p>
          </Reveal>

          <div className="fp-tools">
            {TOOLS.map((tool, index) => {
              const Icon = tool.Icon
              return (
                <Reveal key={tool.title} delay={index * 70} className="fp-tool-wrap">
                  <article className="fp-tool">
                    <span className="fp-tool__icon" aria-hidden="true">
                      <Icon size={22} />
                    </span>
                    <h3>{tool.title}</h3>
                    <p>{tool.description}</p>
                  </article>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      <section
        id="provider-faq"
        className="fp-section fp-faq-section"
        aria-labelledby="fp-faq-title"
      >
        <div className="ln-wrap fp-faq__layout">
          <Reveal className="fp-faq__intro">
            <p className="ln-eyebrow">Provider questions</p>
            <h2 id="fp-faq-title" className="fp-section-title">
              Frequently asked questions for providers
            </h2>
          </Reveal>
          <ProviderFaq items={FAQS} defaultOpenIndex={0} />
        </div>
      </section>

      <section className="fp-section fp-cta-section" aria-labelledby="fp-cta-title">
        <div className="ln-wrap">
          <Reveal className="fp-cta">
            <h2 id="fp-cta-title" className="fp-cta__title">
              Ready to grow your trade on HANDY GRID?
            </h2>
            <p className="fp-cta__text">
              Create your provider account, complete verification, and start receiving bookings
              from customers across Sekondi-Takoradi.
            </p>
            <div className="fp-cta__actions">
              <Link to="/auth/register/provider" className="ln-btn ln-btn--light">
                <span>Create a provider account</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <Link to="/contact" className="ln-btn ln-btn--ghost fp-cta__ghost">
                Contact support
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  )
}
