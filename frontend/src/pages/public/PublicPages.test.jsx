import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, RouterProvider, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { AuthProvider } from '../../context/AuthContext'
import { router } from '../../routes'
import PublicHomePage from './PublicHomePage'
import PublicBrowsePage from './PublicBrowsePage'
import PublicServicePage from './PublicServicePage'
import HowItWorksPage from './HowItWorksPage'
import AboutPage from './AboutPage'
import ContactPage from './ContactPage'
import ForProvidersPage from './ForProvidersPage'
import TermsOfService from '../legal/TermsOfService'
import PrivacyPolicy from '../legal/PrivacyPolicy'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('public pages', () => {
  it('home renders hero and live categories without hard-coded counts', async () => {
    render(
      <MemoryRouter>
        <PublicHomePage />
      </MemoryRouter>,
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: /Find Trusted/ }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Plumbing and electrical')).toBeInTheDocument()
    expect(screen.queryByText(/1,100/)).not.toBeInTheDocument()
    expect(screen.queryByText(/4\.9 \/ 5/)).not.toBeInTheDocument()
  })

  it('browse reads q from the URL and lists matching services', async () => {
    render(
      <MemoryRouter initialEntries={['/services?q=event%20photography']}>
        <PublicBrowsePage />
      </MemoryRouter>,
    )
    expect(await screen.findByText('Event photography coverage')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Event photography coverage' })).toHaveAttribute(
      'href',
      '/services/event-photography-coverage',
    )
  })

  it('service page shows detail and anonymous Book goes to login', async () => {
    render(
      <MemoryRouter initialEntries={['/services/event-photography-coverage']}>
        <AuthProvider>
          <Routes>
            <Route path="/services/:slug" element={<PublicServicePage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Event photography coverage' }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Book' })).toHaveAttribute(
        'href',
        '/auth/login?returnTo=/services/event-photography-coverage',
      ),
    )
  })

  it('static pages render their headings', async () => {
    const cases = [
      [<HowItWorksPage key="h" />, 'How HANDY GRID Works in Takoradi'],
      [<AboutPage key="a" />, /Raising Trust/],
      [<ContactPage key="c" />, 'Get in Touch With HANDY GRID Takoradi'],
      [<ForProvidersPage key="f" />, 'Grow Your Trade Across Takoradi, Sekondi & Tarkwa'],
    ]
    for (const [element, name] of cases) {
      const { unmount } = render(<MemoryRouter>{element}</MemoryRouter>)
      expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument()
      unmount()
    }
  })

  it('legal pages render', async () => {
    const terms = render(
      <MemoryRouter>
        <TermsOfService />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument()
    terms.unmount()
    render(
      <MemoryRouter>
        <PrivacyPolicy />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument()
  })

  it('router renders the legal pages and the public home at /', async () => {
    render(<RouterProvider router={router} />)

    await router.navigate('/terms')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Terms of Service' }),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Browse Services' }),
    ).toHaveAttribute('href', '/services')

    await router.navigate('/privacy')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Privacy Policy' }),
    ).toBeInTheDocument()

    await router.navigate('/')
    expect(
      await screen.findByRole('heading', { level: 1, name: /Find Trusted/ }),
    ).toBeInTheDocument()
    // Header (banner) links specifically: the footer now repeats these
    // link names in its Marketplace/Account columns.
    const banner = within(screen.getByRole('banner'))
    expect(banner.getByRole('link', { name: 'Browse Services' })).toHaveAttribute('href', '/services')
    expect(banner.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login')
  })

  it('router renders /services and sends unknown paths to the 404 screen', async () => {
    render(<RouterProvider router={router} />)
    await router.navigate('/services?q=drone')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Find a service' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Drone aerial footage')).toBeInTheDocument()

    await router.navigate('/definitely-not-a-real-page')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'We could not find that page' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('hg-error-404')).toBeInTheDocument()
  })
})
