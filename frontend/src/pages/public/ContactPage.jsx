import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import usePageMeta from '../../hooks/usePageMeta'
import { useReducedMotion } from '../../hooks/useMotion'
import { siteConfig } from '../../data/siteConfig'
import Reveal from '../../components/landing/Reveal'
import { ArrowRight, Clock, Mail, MapPin } from '../../components/common/LucideIcons.jsx'
import { buildSupportMailto, openMailto } from '../../utils/supportMailto.js'

const SUPPORT_EMAIL = siteConfig.contact.email || 'support@handygrid.com'
const SUPPORT_ADDRESS = siteConfig.contact.address || 'Handy Grid, Accra, Ghana'
const SUPPORT_HOURS = siteConfig.contact.hours || 'We reply within 2 business days.'
const SUPPORT_PHONE = siteConfig.contact.phone
const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}?subject=Handy%20Grid%20support`

const TOPICS = [
  'Booking help',
  'Provider verification',
  'Account and payments',
  'Partnership or general question',
]

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateContact(values) {
  const errors = {}
  if (!values.name.trim()) {
    errors.name = 'Please enter your name.'
  }
  if (!values.email.trim()) {
    errors.email = 'Please enter your email address.'
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.'
  }
  if (values.message.trim().length < 10) {
    errors.message = 'Please enter a message of at least 10 characters.'
  }
  return errors
}

export default function ContactPage() {
  usePageMeta({
    title: 'Get in Touch With HANDY GRID Takoradi',
    description:
      'Need assistance with a booking, provider verification, or partnership across Sekondi-Takoradi? Contact our local support desk.',
  })

  const reducedMotion = useReducedMotion()
  const [values, setValues] = useState({
    name: '',
    email: '',
    topic: TOPICS[0],
    message: '',
  })
  const [errors, setErrors] = useState({})
  const [draftHref, setDraftHref] = useState('')
  const [pendingFocus, setPendingFocus] = useState(null)

  useEffect(() => {
    if (!pendingFocus) return
    document.getElementById(`contact-${pendingFocus}`)?.focus()
    setPendingFocus(null)
  }, [pendingFocus])

  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setDraftHref('')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = validateContact(values)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setDraftHref('')
      setPendingFocus(['name', 'email', 'message'].find((field) => nextErrors[field]) || null)
      return
    }
    setErrors({})
    const href = buildSupportMailto({
      supportEmail: SUPPORT_EMAIL,
      name: values.name,
      email: values.email,
      topic: values.topic,
      message: values.message,
    })
    setDraftHref(href)
    openMailto(href)
  }

  const handleFormAnchorClick = (event) => {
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
    const target = document.getElementById('contact-form')
    if (!target) return
    event.preventDefault()
    window.history.pushState(null, '', '#contact-form')
    target.focus({ preventScroll: true })
    target.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  return (
    <main id="main" className="ct-page">
      <section className="ct-hero" aria-labelledby="ct-hero-title">
        <div className="ln-wrap ct-hero__inner">
          <Reveal className="ct-hero__copy">
            <p className="ln-eyebrow">Takoradi Support Desk</p>
            <h1 id="ct-hero-title" className="ct-hero__title">
              Get in Touch With HANDY GRID Takoradi
            </h1>
            <p className="ct-hero__lede">
              Need assistance with a booking, provider verification, or partnership across
              Sekondi-Takoradi? Our local team responds promptly.
            </p>
            <div className="ct-hero__actions">
              <a href="#contact-form" className="ln-btn" onClick={handleFormAnchorClick}>
                <span>Send a message</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </a>
              <a href={SUPPORT_MAILTO} className="ln-btn ln-btn--ghost">
                Email support
              </a>
            </div>
            <ul className="ct-hero__chips" aria-label="Support topics">
              <li>Booking help</li>
              <li>Provider verification</li>
              <li>Partnerships</li>
            </ul>
          </Reveal>

          <div className="ct-hero__art" aria-hidden="true">
            <span className="ct-hero__art-ring" />
            <div className="ct-hero__mail">
              <Mail size={34} />
            </div>
            <div className="ct-hero__float ct-hero__float--top">
              <span>Booking help</span>
            </div>
            <div className="ct-hero__float ct-hero__float--bottom">
              <span>Provider verification</span>
            </div>
          </div>
        </div>
      </section>

      <section className="ct-section ct-contact" aria-label="Contact options and message form">
        <div className="ln-wrap ct-contact__grid">
          <Reveal
            as="section"
            id="contact-form"
            className="ct-form-card"
            aria-labelledby="ct-form-title"
            tabIndex={-1}
          >
            <div className="ct-form__head">
              <p className="ln-eyebrow">Send a message</p>
              <h2 id="ct-form-title" className="ct-section-title">
                How can we help?
              </h2>
              <p className="ct-section-lede">
                Share a few details and we will prepare an email to our Takoradi support desk.
                This opens your email app; nothing is sent until you press send there.
              </p>
            </div>

            <form className="ct-form" onSubmit={handleSubmit} noValidate>
              <div className="ct-field">
                <label htmlFor="contact-name" className="ct-field__label">
                  Your name
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  className="ct-field__input"
                  value={values.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  aria-invalid={errors.name ? 'true' : undefined}
                  aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  required
                />
                {errors.name && (
                  <p id="contact-name-error" className="ct-field__error" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="ct-field">
                <label htmlFor="contact-email" className="ct-field__label">
                  Email address
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className="ct-field__input"
                  value={values.email}
                  onChange={(event) => updateField('email', event.target.value)}
                  aria-invalid={errors.email ? 'true' : undefined}
                  aria-describedby={errors.email ? 'contact-email-error' : undefined}
                  required
                />
                {errors.email && (
                  <p id="contact-email-error" className="ct-field__error" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="ct-field">
                <label htmlFor="contact-topic" className="ct-field__label">
                  What is this about?
                </label>
                <select
                  id="contact-topic"
                  name="topic"
                  className="ct-field__select"
                  value={values.topic}
                  onChange={(event) => updateField('topic', event.target.value)}
                >
                  {TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ct-field">
                <label htmlFor="contact-message" className="ct-field__label">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  className="ct-field__textarea"
                  value={values.message}
                  onChange={(event) => updateField('message', event.target.value)}
                  aria-invalid={errors.message ? 'true' : undefined}
                  aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  required
                />
                {errors.message && (
                  <p id="contact-message-error" className="ct-field__error" role="alert">
                    {errors.message}
                  </p>
                )}
              </div>

              <button type="submit" className="ln-btn ct-form__submit">
                <span>Open email draft</span>
                <ArrowRight size={16} className="ln-btn__arrow" aria-hidden="true" />
              </button>
              <p className="ct-form__note">
                Your message opens in your email app with the details filled in. You can review
                it before sending.
              </p>
            </form>

            <div className="ct-draft-region" role="status" aria-live="polite">
              {draftHref && (
                <div className="ct-draft">
                  <p className="ct-draft__title">Your email draft is ready.</p>
                  <p>If your email app did not open, use the link below.</p>
                  <a href={draftHref} className="ln-btn ln-btn--ghost ct-draft__link">
                    Open your email app
                  </a>
                </div>
              )}
            </div>
          </Reveal>

          <aside className="ct-aside" aria-label="Support details">
            <Reveal className="ct-support-card" delay={60}>
              <span className="ct-support-card__icon" aria-hidden="true">
                <Mail size={20} />
              </span>
              <h3>Email support</h3>
              <p>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="ct-support-card__mail">
                  {SUPPORT_EMAIL}
                </a>
              </p>
              <a href={SUPPORT_MAILTO} className="ln-btn ln-btn--ghost ct-support-card__action">
                Email us
              </a>
            </Reveal>

            <Reveal className="ct-support-card" delay={100}>
              <span className="ct-support-card__icon" aria-hidden="true">
                <MapPin size={20} />
              </span>
              <h3>Office</h3>
              <p>{SUPPORT_ADDRESS}</p>
              {SUPPORT_PHONE && <p>{SUPPORT_PHONE}</p>}
            </Reveal>

            <Reveal className="ct-support-card" delay={140}>
              <span className="ct-support-card__icon" aria-hidden="true">
                <Clock size={20} />
              </span>
              <h3>Support hours</h3>
              <p>{SUPPORT_HOURS}</p>
            </Reveal>

            <Reveal className="ct-quick" delay={180}>
              <h3>Before you write</h3>
              <p>
                Many questions are covered on the How It Works page. Signed-in customers can
                also manage bookings from their dashboard.
              </p>
              <div className="ct-quick__links">
                <Link to="/how-it-works" className="ln-btn ln-btn--ghost">
                  How It Works
                </Link>
                <Link to="/services" className="ln-btn ln-btn--ghost">
                  Browse services
                </Link>
                <Link to="/auth/login" className="ln-btn ln-btn--ghost">
                  Sign in
                </Link>
              </div>
            </Reveal>
          </aside>
        </div>
      </section>
    </main>
  )
}
