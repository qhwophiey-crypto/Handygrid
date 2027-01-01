import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { TESTIMONIALS } from '../../data/marketplaceData.js'
import AboutPage from './AboutPage'

const PILLARS = [
  [
    'Verified Service Providers',
    'Every artisan completes Ghana Card identity verification, skill certification checks, and reference screening before listing.',
  ],
  [
    'Secure Escrow Payments',
    'Pay safely via MTN Mobile Money, Telecel Cash, or Visa/Mastercard. Funds are released only once your service is completed.',
  ],
  [
    'Transparent Ratings & Reviews',
    'Read unedited reviews and compare verified credentials from confirmed customers in your locality.',
  ],
  [
    'Easy Scheduling & Booking',
    'Select your preferred date and time slot in under two minutes with real-time SMS and WhatsApp confirmation.',
  ],
  [
    'Reliable Local Support',
    'Our Takoradi-based customer care team is ready seven days a week to assist with rescheduling or workmanship guarantees.',
  ],
]

const PROVIDER_BENEFITS = [
  'Zero subscription fees. Pay only on completed bookings',
  'Direct next-day payouts to your MTN MoMo or bank account',
  'Verified digital profile to build lasting customer trust',
]

function renderPage() {
  return render(
    <MemoryRouter>
      <AboutPage />
    </MemoryRouter>,
  )
}

describe('AboutPage', () => {
  it('renders the v7 hero with preserved heading, chips, media, and links', () => {
    renderPage()

    const hero = screen
      .getByRole('heading', {
        level: 1,
        name: 'Raising Trust & Reliability Across Sekondi-Takoradi',
      })
      .closest('section')
    const heroScope = within(hero)

    expect(heroScope.getByText('About HANDY GRID')).toBeInTheDocument()
    expect(
      heroScope.getByText(/HANDY GRID is a Ghana-first marketplace built to make local services/),
    ).toBeInTheDocument()
    expect(heroScope.getByRole('link', { name: 'Find a service' })).toHaveAttribute(
      'href',
      '/services',
    )
    expect(heroScope.getByRole('link', { name: 'How it works' })).toHaveAttribute(
      'href',
      '/how-it-works',
    )
    expect(heroScope.getByText('Local to Sekondi-Takoradi')).toBeInTheDocument()
    expect(heroScope.getByText('Verified local providers')).toBeInTheDocument()
    expect(heroScope.getByText('Escrow-protected payments')).toBeInTheDocument()
    expect(
      heroScope.getByAltText('Smiling local plumber repairing a kitchen tap in Takoradi'),
    ).toBeInTheDocument()
    expect(
      heroScope.getByText('Built in Takoradi for local households and businesses'),
    ).toBeInTheDocument()
  })

  it('renders the mission section and 30-day assurance card', () => {
    renderPage()

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Built for accountability, safety, and everyday convenience.',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Finding dependable tradespeople should not depend on guesswork or last-minute phone calls/,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText(/We are building a Ghana-first marketplace/)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: '30-Day Service Assurance' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /If an issue arises with a completed repair booked through HANDY GRID/,
      ),
    ).toBeInTheDocument()
  })

  it('renders all five trust pillars', () => {
    renderPage()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Trust built into every booking.' }),
    ).toBeInTheDocument()
    PILLARS.forEach(([title, description]) => {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument()
      expect(screen.getByText(description)).toBeInTheDocument()
    })
  })

  it('renders the three customer stories with photos, quotes, and accessible ratings', () => {
    renderPage()

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Trusted by Households and Businesses Across Takoradi & Environs',
      }),
    ).toBeInTheDocument()
    TESTIMONIALS.forEach((item) => {
      expect(screen.getByText(item.name)).toBeInTheDocument()
      expect(screen.getByAltText(`Portrait of ${item.name}`)).toBeInTheDocument()
      expect(screen.getByText(item.quote)).toBeInTheDocument()
      expect(screen.getByText(item.serviceUsed)).toBeInTheDocument()
    })
    expect(screen.getAllByRole('img', { name: '5 out of 5 stars' })).toHaveLength(3)
  })

  it('renders the compact provider invitation band with working links', () => {
    renderPage()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Turn your skills into opportunities.' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Join skilled plumbers, electricians, hairstylists, tutors/),
    ).toBeInTheDocument()
    PROVIDER_BENEFITS.forEach((benefit) => {
      expect(screen.getByText(benefit)).toBeInTheDocument()
    })
    expect(
      screen.getByAltText('Ghanaian carpenter measuring timber at a sunlit workshop bench'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Join as a provider' })).toHaveAttribute(
      'href',
      '/auth/register/provider',
    )
    expect(screen.getByRole('link', { name: 'Why join HANDY GRID' })).toHaveAttribute(
      'href',
      '/for-providers',
    )
  })

  it('renders the closing CTA with service and support links', () => {
    renderPage()

    const heading = screen.getByRole('heading', {
      level: 2,
      name: 'Your next trusted professional is just a click away.',
    })
    const cta = heading.closest('section') || document.body
    const ctaScope = within(cta)
    expect(
      ctaScope.getByText(
        /Browse verified specialists across Sekondi-Takoradi, read confirmed customer reviews/,
      ),
    ).toBeInTheDocument()
    expect(ctaScope.getByRole('link', { name: 'Find a service' })).toHaveAttribute(
      'href',
      '/services',
    )
    expect(ctaScope.getByRole('link', { name: 'Contact support' })).toHaveAttribute(
      'href',
      '/contact',
    )
  })
})
