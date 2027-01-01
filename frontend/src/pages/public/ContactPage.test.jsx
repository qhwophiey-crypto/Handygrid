import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as supportMailto from '../../utils/supportMailto.js'
import ContactPage from './ContactPage'

const originalScrollIntoView = Element.prototype.scrollIntoView
const originalMatchMedia = window.matchMedia
const originalPushState = window.history.pushState

afterEach(() => {
  if (originalScrollIntoView === undefined) delete Element.prototype.scrollIntoView
  else Element.prototype.scrollIntoView = originalScrollIntoView
  window.matchMedia = originalMatchMedia
  window.history.pushState = originalPushState
  vi.restoreAllMocks()
})

function renderPage() {
  return render(
    <MemoryRouter>
      <ContactPage />
    </MemoryRouter>,
  )
}

function stubAnchorEnvironment({ reduced = false } = {}) {
  const scrollSpy = vi.fn()
  Element.prototype.scrollIntoView = scrollSpy
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const pushState = vi.fn()
  window.history.pushState = pushState
  return { scrollSpy, pushState }
}

describe('ContactPage', () => {
  it('renders the v7 hero with preserved heading, actions, and chips', () => {
    renderPage()

    const hero = screen
      .getByRole('heading', { level: 1, name: 'Get in Touch With HANDY GRID Takoradi' })
      .closest('section')
    const heroScope = within(hero)

    expect(heroScope.getByText('Takoradi Support Desk')).toBeInTheDocument()
    expect(
      heroScope.getByText(
        /Need assistance with a booking, provider verification, or partnership across Sekondi-Takoradi/,
      ),
    ).toBeInTheDocument()
    expect(heroScope.getByRole('link', { name: 'Send a message' })).toHaveAttribute(
      'href',
      '#contact-form',
    )
    expect(heroScope.getByRole('link', { name: 'Email support' })).toHaveAttribute(
      'href',
      'mailto:support@handygrid.com?subject=Handy%20Grid%20support',
    )
    const chips = within(heroScope.getByRole('list', { name: 'Support topics' }))
    expect(chips.getByText('Booking help')).toBeInTheDocument()
    expect(chips.getByText('Provider verification')).toBeInTheDocument()
    expect(chips.getByText('Partnerships')).toBeInTheDocument()
  })

  it('renders support cards and quick links with working contact targets', () => {
    renderPage()

    expect(screen.getByRole('heading', { level: 3, name: 'Email support' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Office' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Support hours' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Before you write' })).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'support@handygrid.com' })).toHaveAttribute(
      'href',
      'mailto:support@handygrid.com',
    )
    expect(screen.getByRole('link', { name: 'Email us' })).toHaveAttribute(
      'href',
      'mailto:support@handygrid.com?subject=Handy%20Grid%20support',
    )
    expect(screen.getByText('Handy Grid, Accra, Ghana')).toBeInTheDocument()
    expect(screen.getByText('We reply within 2 business days.')).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'How It Works' })).toHaveAttribute(
      'href',
      '/how-it-works',
    )
    expect(screen.getByRole('link', { name: 'Browse services' })).toHaveAttribute(
      'href',
      '/services',
    )
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login')
  })

  it('validates empty fields, links errors, focuses the first field, and does not open mail', async () => {
    const user = userEvent.setup()
    const openSpy = vi.spyOn(supportMailto, 'openMailto').mockImplementation(() => {})
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Open email draft' }))

    expect(screen.getByText('Please enter your name.')).toBeInTheDocument()
    expect(screen.getByText('Please enter your email address.')).toBeInTheDocument()
    expect(
      screen.getByText('Please enter a message of at least 10 characters.'),
    ).toBeInTheDocument()

    const nameInput = screen.getByLabelText('Your name')
    expect(nameInput).toHaveAttribute('aria-invalid', 'true')
    expect(nameInput).toHaveAttribute('aria-describedby', 'contact-name-error')
    expect(nameInput).toHaveFocus()
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Message')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('Your email draft is ready.')).not.toBeInTheDocument()
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('rejects an invalid email address and a short message', async () => {
    const user = userEvent.setup()
    const openSpy = vi.spyOn(supportMailto, 'openMailto').mockImplementation(() => {})
    renderPage()

    await user.type(screen.getByLabelText('Your name'), 'Ama Mensah')
    await user.type(screen.getByLabelText('Email address'), 'not-an-email')
    await user.type(screen.getByLabelText('Message'), 'Too short')
    await user.click(screen.getByRole('button', { name: 'Open email draft' }))

    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument()
    expect(
      screen.getByText('Please enter a message of at least 10 characters.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Please enter your name.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Email address')).toHaveFocus()
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('builds the mailto draft, opens it, shows the fallback link, and clears on edit', async () => {
    const user = userEvent.setup()
    const openSpy = vi.spyOn(supportMailto, 'openMailto').mockImplementation(() => {})
    renderPage()

    await user.type(screen.getByLabelText('Your name'), 'Ama Mensah')
    await user.type(screen.getByLabelText('Email address'), 'ama@example.com')
    await user.selectOptions(
      screen.getByLabelText('What is this about?'),
      'Provider verification',
    )
    await user.type(
      screen.getByLabelText('Message'),
      'My kitchen tap is leaking and needs a visit this week.',
    )
    await user.click(screen.getByRole('button', { name: 'Open email draft' }))

    expect(openSpy).toHaveBeenCalledTimes(1)
    const href = openSpy.mock.calls[0][0]
    expect(href.startsWith('mailto:support@handygrid.com?subject=')).toBe(true)
    const url = new URL(href)
    expect(url.searchParams.get('subject')).toBe('HandyGrid support: Provider verification')
    const body = url.searchParams.get('body')
    expect(body).toContain('Name: Ama Mensah')
    expect(body).toContain('Email: ama@example.com')
    expect(body).toContain('Topic: Provider verification')
    expect(body).toContain('My kitchen tap is leaking and needs a visit this week.')

    const status = screen.getByRole('status')
    expect(within(status).getByText('Your email draft is ready.')).toBeInTheDocument()
    expect(
      within(status).getByText('If your email app did not open, use the link below.'),
    ).toBeInTheDocument()
    expect(within(status).getByRole('link', { name: 'Open your email app' })).toHaveAttribute(
      'href',
      href,
    )

    await user.type(screen.getByLabelText('Message'), ' Thanks')

    expect(screen.queryByText('Your email draft is ready.')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('moves focus and smooth-scrolls to the form when Send a message is used', async () => {
    const user = userEvent.setup()
    const { scrollSpy, pushState } = stubAnchorEnvironment({ reduced: false })
    renderPage()

    await user.click(screen.getByRole('link', { name: 'Send a message' }))

    const target = document.getElementById('contact-form')
    expect(target).toHaveAttribute('tabindex', '-1')
    expect(target).toHaveFocus()
    expect(pushState).toHaveBeenCalledWith(null, '', '#contact-form')
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('uses instant scrolling for Send a message when reduced motion is requested', async () => {
    const user = userEvent.setup()
    const { scrollSpy } = stubAnchorEnvironment({ reduced: true })
    renderPage()

    await user.click(screen.getByRole('link', { name: 'Send a message' }))

    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
  })
})
