import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ForProvidersPage from './ForProvidersPage'

const HERO_ALT = 'A Ghanaian service provider at work'
const originalScrollIntoView = Element.prototype.scrollIntoView
const originalMatchMedia = window.matchMedia

afterEach(() => {
  if (originalScrollIntoView === undefined) delete Element.prototype.scrollIntoView
  else Element.prototype.scrollIntoView = originalScrollIntoView
  window.matchMedia = originalMatchMedia
  vi.restoreAllMocks()
})

function stubEnvironment({ reduced = false } = {}) {
  const scrollSpy = vi.fn()
  Element.prototype.scrollIntoView = scrollSpy
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  return { scrollSpy }
}

function renderPage(initialEntry = '/for-providers') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ForProvidersPage />
    </MemoryRouter>,
  )
}

const BENEFITS = [
  [
    'Get discovered by nearby customers',
    'Your verified profile, services, prices, and reviews appear to customers searching across Sekondi-Takoradi.',
  ],
  [
    'Manage your work in one place',
    'Keep your calendar, services, and prices in one place, and message customers in-app.',
  ],
  [
    'Get paid through escrow',
    'Payments are held securely and released after the customer approves completed work, with wallet and payout tracking.',
  ],
  [
    'Build lasting trust',
    'Grow a review history from completed, verified jobs and show customers your verified credentials.',
  ],
]

const STEPS = [
  [
    'Create your provider account',
    'Register as a provider and tell us which trades you offer across Sekondi-Takoradi.',
  ],
  [
    'Complete your profile and verification',
    'Add your display name, headline, experience, services, and submit your Ghana Card, trade credentials, and local references for vetting.',
  ],
  [
    'Get approved and publish your services',
    'Once our Takoradi vetting team approves your profile, publish your services, prices, and availability.',
  ],
  [
    'Receive bookings and get paid',
    'Respond to instant bookings or customer requests, message customers in-app, and receive escrow-protected payouts after completed work.',
  ],
]

const TOOLS = [
  [
    'Services and prices',
    'List the services you offer, describe what is included, and set clear prices or quote-based work.',
  ],
  [
    'Availability',
    'Set when you can work so customers can book eligible time slots or send a request.',
  ],
  [
    'Bookings and messages',
    'Manage booking requests, message customers in-app, and keep track of job status and arrival updates.',
  ],
  [
    'Wallet, payouts, and reviews',
    'Track escrow payments, manage payouts to Mobile Money or bank, and build reviews from completed jobs.',
  ],
]

const FAQ_QUESTIONS = [
  'What does it cost to join HANDY GRID?',
  'How are providers verified?',
  'How and when do I get paid?',
  'Who decides my prices?',
  'Which areas can I serve?',
]

describe('ForProvidersPage', () => {
  it('renders the v7 hero with preserved heading, actions, chips, and media', () => {
    renderPage()

    const hero = screen
      .getByRole('heading', {
        level: 1,
        name: 'Grow Your Trade Across Takoradi, Sekondi & Tarkwa',
      })
      .closest('section')
    const heroScope = within(hero)

    expect(heroScope.getByText('For Skilled Artisans & Specialists')).toBeInTheDocument()
    expect(
      heroScope.getByText(
        /Receive verified customer bookings, build a trusted reputation, and get paid promptly/,
      ),
    ).toBeInTheDocument()
    expect(heroScope.getByRole('link', { name: 'Create a provider account' })).toHaveAttribute(
      'href',
      '/auth/register/provider',
    )
    expect(heroScope.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login')
    expect(heroScope.getByText('Keep your own schedule')).toBeInTheDocument()
    expect(heroScope.getByText('Escrow-secured payments')).toBeInTheDocument()
    expect(heroScope.getByText('Build verified reviews')).toBeInTheDocument()
    const heroImg = heroScope.getByAltText(HERO_ALT)
    expect(heroImg).toBeInTheDocument()
    expect(heroImg).toHaveAttribute(
      'src',
      expect.stringContaining('provider_opportunity_ghana_1794927093790.jpg'),
    )
    expect(heroScope.getByText('For local professionals across Sekondi-Takoradi')).toBeInTheDocument()
  })

  it('renders why-join benefits, approval steps, and workspace tools', () => {
    renderPage()

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Built to help local professionals get found and get paid.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText(/HANDY GRID brings customers who are ready to book/)).toBeInTheDocument()
    BENEFITS.forEach(([title, description]) => {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument()
      expect(screen.getByText(description)).toBeInTheDocument()
    })

    const approval = document.getElementById('approval')
    expect(approval).not.toBeNull()
    expect(approval).toHaveAttribute('tabindex', '-1')
    const approvalScope = within(approval)
    expect(
      approvalScope.getByRole('heading', { level: 2, name: 'How to become a verified provider' }),
    ).toBeInTheDocument()
    expect(
      approvalScope.getByText(
        'Every provider is reviewed before appearing on the marketplace, so customers can book with confidence.',
      ),
    ).toBeInTheDocument()
    STEPS.forEach(([title, description]) => {
      expect(approvalScope.getByRole('heading', { level: 3, name: title })).toBeInTheDocument()
      expect(approvalScope.getByText(description)).toBeInTheDocument()
    })

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Everything you need to run your trade in one place.',
      }),
    ).toBeInTheDocument()
    TOOLS.forEach(([title, description]) => {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument()
      expect(screen.getByText(description)).toBeInTheDocument()
    })
  })

  it('renders the provider FAQ accordion with five items and single-open toggling', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Frequently asked questions for providers' }),
    ).toBeInTheDocument()
    const triggers = FAQ_QUESTIONS.map((question) =>
      screen.getByRole('button', { name: question }),
    )
    expect(triggers).toHaveLength(5)
    expect(triggers[0]).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('region', { name: FAQ_QUESTIONS[0] })).toHaveTextContent(
      'There are zero subscription fees.',
    )

    await user.click(triggers[1])

    expect(triggers[1]).toHaveAttribute('aria-expanded', 'true')
    expect(triggers[0]).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('region', { name: FAQ_QUESTIONS[1] })).toHaveTextContent(
      'Ghana Card identity verification',
    )
    expect(screen.queryByRole('region', { name: FAQ_QUESTIONS[0] })).not.toBeInTheDocument()

    await user.click(triggers[1])

    expect(triggers[1]).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: FAQ_QUESTIONS[1] })).not.toBeInTheDocument()
  })

  it('renders the closing CTA and does not render the old shared sections', () => {
    renderPage()

    const heading = screen.getByRole('heading', {
      level: 2,
      name: 'Ready to grow your trade on HANDY GRID?',
    })
    const cta = heading.closest('section')
    expect(cta).not.toBeNull()
    const ctaScope = within(cta)
    expect(
      ctaScope.getByText(
        /Create your provider account, complete verification, and start receiving bookings/,
      ),
    ).toBeInTheDocument()
    expect(ctaScope.getByRole('link', { name: 'Create a provider account' })).toHaveAttribute(
      'href',
      '/auth/register/provider',
    )
    expect(ctaScope.getByRole('link', { name: 'Contact support' })).toHaveAttribute(
      'href',
      '/contact',
    )

    expect(screen.queryByText(/Why Choose HANDY GRID/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Turn Your Skills Into Opportunities.')).not.toBeInTheDocument()
  })

  it('renders the ResilientImage fallback with initials when the hero photo fails', () => {
    renderPage()

    fireEvent.error(screen.getByAltText(HERO_ALT))

    expect(screen.getByRole('img', { name: HERO_ALT })).toHaveTextContent('HG')
  })

  it('focuses and smooth-scrolls to #approval on direct hash load', () => {
    const { scrollSpy } = stubEnvironment({ reduced: false })
    renderPage('/for-providers#approval')

    const approval = document.getElementById('approval')
    expect(approval).toHaveFocus()
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('uses instant scrolling for #approval when reduced motion is requested', () => {
    const { scrollSpy } = stubEnvironment({ reduced: true })
    renderPage('/for-providers#approval')

    expect(document.getElementById('approval')).toHaveFocus()
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
  })

  it('focuses and scrolls when navigating to #approval through a Link, including repeat clicks', async () => {
    const user = userEvent.setup()
    const { scrollSpy } = stubEnvironment({ reduced: false })
    render(
      <MemoryRouter initialEntries={['/for-providers']}>
        <Routes>
          <Route
            path="/for-providers"
            element={
              <>
                <Link to="/for-providers#approval">Jump to approval</Link>
                <ForProvidersPage />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: 'Jump to approval' })
    const approval = document.getElementById('approval')

    await user.click(link)
    expect(approval).toHaveFocus()
    expect(scrollSpy).toHaveBeenLastCalledWith({ behavior: 'smooth', block: 'start' })

    scrollSpy.mockClear()
    await user.click(link)

    await waitFor(() => expect(approval).toHaveFocus())
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('ignores a malformed percent-encoded hash without crashing', () => {
    const { scrollSpy } = stubEnvironment({ reduced: false })

    expect(() => renderPage('/for-providers#%')).not.toThrow()
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Grow Your Trade Across Takoradi, Sekondi & Tarkwa',
      }),
    ).toBeInTheDocument()
    expect(scrollSpy).not.toHaveBeenCalled()
  })

  it('keeps the hero photo transform unset and registers no scroll listeners under reduced motion', () => {
    stubEnvironment({ reduced: true })
    const addSpy = vi.spyOn(window, 'addEventListener')

    renderPage()

    expect(document.querySelector('.fp-hero__photo').style.transform).toBe('')
    expect(
      addSpy.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize'),
    ).toHaveLength(0)
    const reveals = [...document.querySelectorAll('.ln-reveal')]
    expect(reveals.length).toBeGreaterThan(0)
    reveals.forEach((node) => expect(node).toHaveClass('ln-reveal--in'))
  })

  it('cleans up scroll and resize listeners on unmount', () => {
    stubEnvironment({ reduced: false })
    const addSpy = vi.spyOn(window, 'addEventListener')
    const removeSpy = vi.spyOn(window, 'removeEventListener')

    const { unmount } = renderPage()

    const added = (type) => addSpy.mock.calls.filter(([eventType]) => eventType === type).length
    const removed = (type) =>
      removeSpy.mock.calls.filter(([eventType]) => eventType === type).length
    expect(added('scroll')).toBeGreaterThan(0)
    expect(added('resize')).toBeGreaterThan(0)

    unmount()

    expect(removed('scroll')).toBeGreaterThanOrEqual(added('scroll'))
    expect(removed('resize')).toBeGreaterThanOrEqual(added('resize'))
  })
})
