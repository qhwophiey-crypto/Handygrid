import { useRef } from 'react'
import { Link } from 'react-router'
import usePageMeta from '../../hooks/usePageMeta'
import { useReducedMotion, useScrollProgress } from '../../hooks/useMotion'
import Reveal from '../../components/landing/Reveal'
import { ResilientImage } from '../../components/common/ResilientImage.jsx'
import { assetUrl } from '../../utils/assetUrl.js'
import { TESTIMONIALS } from '../../data/marketplaceData.js'
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Headphones,
  Lock,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Star,
} from '../../components/common/LucideIcons.jsx'

const TRUST_PILLARS = [
  {
    title: 'Verified Service Providers',
    description:
      'Every artisan completes Ghana Card identity verification, skill certification checks, and reference screening before listing.',
    Icon: BadgeCheck,
  },
  {
    title: 'Secure Escrow Payments',
    description:
      'Pay safely via MTN Mobile Money, Telecel Cash, or Visa/Mastercard. Funds are released only once your service is completed.',
    Icon: Lock,
  },
  {
    title: 'Transparent Ratings & Reviews',
    description:
      'Read unedited reviews and compare verified credentials from confirmed customers in your locality.',
    Icon: MessageSquareText,
  },
  {
    title: 'Easy Scheduling & Booking',
    description:
      'Select your preferred date and time slot in under two minutes with real-time SMS and WhatsApp confirmation.',
    Icon: CalendarClock,
  },
  {
    title: 'Reliable Local Support',
    description:
      'Our Takoradi-based customer care team is ready seven days a week to assist with rescheduling or workmanship guarantees.',
    Icon: Headphones,
  },
]

const PROVIDER_BENEFITS = [
  'Zero subscription fees. Pay only on completed bookings',
  'Direct next-day payouts to your MTN MoMo or bank account',
  'Verified digital profile to build lasting customer trust',
]

function initialsFor(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export default function AboutPage() {
  usePageMeta({
    title: 'About HANDY GRID: Raising Trust & Reliability Across Sekondi-Takoradi',
    description:
      'Learn how HANDY GRID brings verified profiles, Mobile Money escrow protection, and reliable local support to households and businesses in Takoradi.',
  })

  const reduced = useReducedMotion()
  const heroRef = useRef(null)
  const providerRef = useRef(null)
  const heroProgress = useScrollProgress(heroRef, { disabled: reduced, fromTop: true })
  const providerProgress = useScrollProgress(providerRef, { disabled: reduced })

  const heroP = Math.min(1, Math.max(0, heroProgress))
  const heroPhotoStyle = reduced
    ? undefined
    : { transform: `translate3d(0, ${Math.round(heroP * 26)}px, 0) scale(${1 + heroP * 0.04})` }
  const providerP = Math.min(1, Math.max(0, providerProgress))
  const providerScale = reduced ? 1 : 1.08 - providerP * 0.08

  return (
    <main id="main" className="ab-page">
      <section className="ab-hero" aria-labelledby="ab-hero-title">
        <div className="ln-wrap ab-hero__inner">
          <Reveal className="ab-hero__copy">
            <p className="ln-eyebrow">About HANDY GRID</p>
            <h1 id="ab-hero-title" className="ab-hero__title">
              Raising Trust &amp; Reliability Across Sekondi-Takoradi
            </h1>
            <p className="ab-hero__lede">
              HANDY GRID is a Ghana-first marketplace built to make local services easier to find,
              easier to compare, and safer to book. We connect households and businesses across
              Sekondi-Takoradi with verified local professionals.
            </p>
            <div className="ab-hero__actions">
              <Link to="/services" className="ln-btn">
                <span>Find a service</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <Link to="/how-it-works" className="ln-btn ln-btn--ghost">
                How it works
              </Link>
            </div>
            <ul className="ab-hero__chips">
              <li>
                <MapPin size={15} aria-hidden="true" />
                <span>Local to Sekondi-Takoradi</span>
              </li>
              <li>
                <BadgeCheck size={15} aria-hidden="true" />
                <span>Verified local providers</span>
              </li>
              <li>
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Escrow-protected payments</span>
              </li>
            </ul>
          </Reveal>

          <div className="ab-hero__media" ref={heroRef}>
            <span className="ab-hero__glow" aria-hidden="true" />
            <div className="ab-hero__photo" style={heroPhotoStyle}>
              <ResilientImage
                src={assetUrl('images/hero_real_human_takoradi_1794929542762.jpg')}
                alt="Smiling local plumber repairing a kitchen tap in Takoradi"
                initials="HG"
                className="ab-hero__img"
              />
            </div>
            <div className="ab-hero__caption">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Built in Takoradi for local households and businesses</span>
            </div>
          </div>
        </div>
      </section>

      <section id="mission" className="ab-section ab-mission" aria-labelledby="ab-mission-title">
        <div className="ln-wrap ab-mission__grid">
          <Reveal className="ab-mission__copy">
            <p className="ln-eyebrow">Our mission</p>
            <h2 id="ab-mission-title" className="ab-section-title">
              Built for accountability, safety, and everyday convenience.
            </h2>
            <p>
              Finding dependable tradespeople should not depend on guesswork or last-minute phone
              calls. HANDY GRID brings structure, verified profiles, and reliable standards to
              local services across Takoradi and its environs.
            </p>
            <p>
              We are building a Ghana-first marketplace where customers can see who they are
              hiring, what a service includes, and how payment is protected before they commit.
              For local professionals, HANDY GRID opens a steady channel to nearby customers
              without relying on word of mouth alone.
            </p>
          </Reveal>

          <Reveal className="ab-assurance" delay={90}>
            <span className="ab-assurance__icon" aria-hidden="true">
              <ShieldCheck size={24} />
            </span>
            <h3>30-Day Service Assurance</h3>
            <p>
              If an issue arises with a completed repair booked through HANDY GRID, our support
              team coordinates a prompt follow-up resolution.
            </p>
          </Reveal>
        </div>
      </section>

      <section
        id="trust"
        className="ab-section ab-pillars-section"
        aria-labelledby="ab-trust-title"
      >
        <div className="ln-wrap">
          <Reveal className="ab-section__head">
            <p className="ln-eyebrow">What you can count on</p>
            <h2 id="ab-trust-title" className="ab-section-title">
              Trust built into every booking.
            </h2>
          </Reveal>

          <div className="ab-pillars">
            {TRUST_PILLARS.map((pillar, index) => {
              const Icon = pillar.Icon
              return (
                <Reveal key={pillar.title} delay={index * 60} className="ab-pillar-wrap">
                  <article className="ab-pillar">
                    <span className="ab-pillar__icon" aria-hidden="true">
                      <Icon size={22} />
                    </span>
                    <h3>{pillar.title}</h3>
                    <p>{pillar.description}</p>
                  </article>
                </Reveal>
              )
            })}
          </div>
        </div>
      </section>

      <section id="stories" className="ab-section ab-stories" aria-labelledby="ab-stories-title">
        <div className="ln-wrap">
          <Reveal className="ab-section__head">
            <p className="ln-eyebrow">Customer stories</p>
            <h2 id="ab-stories-title" className="ab-section-title">
              Trusted by Households and Businesses Across Takoradi &amp; Environs
            </h2>
          </Reveal>

          <div className="ab-stories__grid">
            {TESTIMONIALS.map((item, index) => (
              <Reveal key={item.id} delay={index * 80} className="ab-story-wrap">
                <article className="ab-story">
                  <div className="ab-story__media">
                    <ResilientImage
                      src={item.image}
                      alt={`Portrait of ${item.name}`}
                      initials={initialsFor(item.name)}
                      loading="lazy"
                      decoding="async"
                      className="ab-story__img"
                    />
                  </div>
                  <div className="ab-story__body">
                    <div
                      className="ab-story__rating"
                      role="img"
                      aria-label={`${item.rating} out of 5 stars`}
                    >
                      {Array.from({ length: item.rating }).map((_, starIndex) => (
                        <Star
                          key={starIndex}
                          size={15}
                          fill="currentColor"
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <blockquote className="ab-story__quote">
                      <p>{item.quote}</p>
                    </blockquote>
                    <footer className="ab-story__foot">
                      <div>
                        <p className="ab-story__name">{item.name}</p>
                        <p className="ab-story__meta">
                          {item.role}, {item.locality}
                        </p>
                      </div>
                      <span className="ab-story__service">{item.serviceUsed}</span>
                    </footer>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section
        id="providers"
        className="ab-section ab-provider"
        aria-labelledby="ab-provider-title"
      >
        <div className="ln-wrap">
          <Reveal className="ab-provider__panel">
            <div className="ab-provider__copy">
              <p className="ln-eyebrow">For skilled artisans and specialists</p>
              <h2 id="ab-provider-title" className="ab-section-title">
                Turn your skills into opportunities.
              </h2>
              <p className="ab-section-lede">
                Join skilled plumbers, electricians, hairstylists, tutors, caterers, and mechanics
                across Sekondi-Takoradi receiving steady, verified customer bookings in their
                neighbourhood.
              </p>
              <ul className="ab-provider__list">
                {PROVIDER_BENEFITS.map((benefit) => (
                  <li key={benefit}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
              <div className="ab-provider__actions">
                <Link to="/auth/register/provider" className="ln-btn">
                  <span>Join as a provider</span>
                  <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
                </Link>
                <Link
                  to="/for-providers"
                  className="ln-btn ln-btn--ghost ab-provider__ghost"
                >
                  Why join HANDY GRID
                </Link>
              </div>
            </div>

            <div className="ab-provider__media" ref={providerRef}>
              <div
                className="ab-provider__photo"
                style={reduced ? undefined : { transform: `scale(${providerScale})` }}
              >
                <ResilientImage
                  src={assetUrl('images/provider_carpenter_clean_1794928920701.jpg')}
                  alt="Ghanaian carpenter measuring timber at a sunlit workshop bench"
                  initials="HG"
                  loading="lazy"
                  decoding="async"
                  className="ab-provider__img"
                />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="ab-section ab-cta-section" aria-labelledby="ab-cta-title">
        <div className="ln-wrap">
          <Reveal className="ab-cta">
            <h2 id="ab-cta-title" className="ab-cta__title">
              Your next trusted professional is just a click away.
            </h2>
            <p className="ab-cta__text">
              Browse verified specialists across Sekondi-Takoradi, read confirmed customer
              reviews, and schedule help at your convenience.
            </p>
            <div className="ab-cta__actions">
              <Link to="/services" className="ln-btn ln-btn--light">
                <span>Find a service</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </Link>
              <Link to="/contact" className="ln-btn ln-btn--ghost ab-cta__ghost">
                Contact support
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  )
}
