import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import HowItWorksPage from './HowItWorksPage'

const FAQ_QUESTIONS = [
  'How are professionals verified in Takoradi?',
  'How does Mobile Money escrow work?',
  'Which areas around Takoradi are covered?',
  'Can I book instantly or request a time?',
  'How do I stay in touch after booking?',
]

function renderPage() {
  return render(
    <MemoryRouter>
      <HowItWorksPage />
    </MemoryRouter>,
  )
}

describe('HowItWorksPage', () => {
  it('renders the hero, trust chips, and primary anchors', () => {
    renderPage()

    expect(
      screen.getByRole('heading', { level: 1, name: 'How HANDY GRID Works in Takoradi' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Booking and escrow guide')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find a service' })).toHaveAttribute('href', '/services')
    expect(screen.getByRole('link', { name: 'How escrow works' })).toHaveAttribute('href', '#escrow')
    expect(screen.getByText('Escrow-protected payments')).toBeInTheDocument()
    expect(screen.getByText('Verified local providers')).toBeInTheDocument()
    expect(screen.getByText('In-app chat and tracking')).toBeInTheDocument()
  })

  it('renders the four-step journey section', () => {
    renderPage()

    expect(
      screen.getByRole('heading', { level: 2, name: 'From search to sign-off in four clear steps' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Find a service' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Choose a professional' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Book and pay into escrow' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Chat, track, and approve' }),
    ).toBeInTheDocument()
  })

  it('renders escrow stages, payment methods, guarantee points, and trust checks', () => {
    renderPage()

    expect(document.getElementById('escrow')).not.toBeNull()
    expect(document.getElementById('trust')).not.toBeNull()
    expect(document.getElementById('faq')).not.toBeNull()

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Your money moves only when you approve the work',
      }),
    ).toBeInTheDocument()
    ;['You book', 'Funds held', 'You approve', 'Provider paid'].forEach((stage) => {
      expect(screen.getByText(stage)).toBeInTheDocument()
    })
    ;['MTN MoMo', 'Telecel Cash', 'Debit or credit card'].forEach((method) => {
      expect(screen.getByText(method)).toBeInTheDocument()
    })
    expect(screen.getByText('Unique dispatch reference for every booking')).toBeInTheDocument()
    expect(screen.getByText('Arrival window updates and booking tracking')).toBeInTheDocument()
    expect(screen.getByText('30-day workmanship follow-up support')).toBeInTheDocument()

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Every provider is checked before they can be booked',
      }),
    ).toBeInTheDocument()
    ;['Identity check', 'Trade credentials', 'Local references', 'Real customer reviews'].forEach(
      (card) => {
        expect(screen.getByRole('heading', { level: 3, name: card })).toBeInTheDocument()
      },
    )
    expect(
      screen.getByText('If a provider cancels or a job is disputed, your escrow is returned.'),
    ).toBeInTheDocument()
  })

  it('renders five FAQ items and toggles a single open answer', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Frequently asked questions' }),
    ).toBeInTheDocument()

    const triggers = FAQ_QUESTIONS.map((question) =>
      screen.getByRole('button', { name: question }),
    )
    expect(triggers).toHaveLength(5)
    expect(triggers[0]).toHaveAttribute('aria-expanded', 'true')
    FAQ_QUESTIONS.slice(1).forEach((_, index) => {
      expect(triggers[index + 1]).toHaveAttribute('aria-expanded', 'false')
    })

    const faqRegion = screen.getByRole('region', { name: FAQ_QUESTIONS[0] })
    expect(faqRegion).toHaveTextContent('Ghana Card identity verification')

    await user.click(triggers[1])

    expect(triggers[1]).toHaveAttribute('aria-expanded', 'true')
    expect(triggers[0]).toHaveAttribute('aria-expanded', 'false')
    const escrowRegion = screen.getByRole('region', { name: FAQ_QUESTIONS[1] })
    expect(escrowRegion).toHaveTextContent('payment is safeguarded')
    expect(screen.queryByRole('region', { name: FAQ_QUESTIONS[0] })).not.toBeInTheDocument()

    await user.click(triggers[1])

    expect(triggers[1]).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: FAQ_QUESTIONS[1] })).not.toBeInTheDocument()
  })

  it('renders the closing calls to action', () => {
    renderPage()

    const ctaHeading = screen.getByRole('heading', {
      level: 2,
      name: 'Find the right local professional for your next job.',
    })
    const cta = ctaHeading.closest('section') || document.body
    const ctaScope = within(cta)
    expect(ctaScope.getByRole('link', { name: 'Browse services' })).toHaveAttribute(
      'href',
      '/services',
    )
    expect(ctaScope.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/auth/register',
    )
  })
})
