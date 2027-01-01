import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import TermsOfService from './TermsOfService'
import PrivacyPolicy from './PrivacyPolicy'

function tocLinks() {
  const toc = screen.getByRole('navigation', { name: 'On this page' })
  return within(toc).getAllByRole('link')
}

describe('Legal pages', () => {
  it('renders Terms of Service with all 17 sections and TOC links preserved', () => {
    const { unmount } = render(
      <MemoryRouter>
        <TermsOfService />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Handy Grid, Anaji, Takoradi, Western Region, Ghana. Governed by the laws of Ghana.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('17 sections')).toBeInTheDocument()

    const sections = document.querySelectorAll('.prose section')
    expect(sections).toHaveLength(17)
    const links = tocLinks()
    expect(links).toHaveLength(17)
    links.forEach((link) => {
      const id = link.getAttribute('href').slice(1)
      const section = document.getElementById(id)
      expect(section).not.toBeNull()
      expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent(
        link.textContent,
      )
    })

    const text = document.body.textContent
    expect(text).toContain('By creating an account or using Handy Grid')
    expect(text).toContain('governed by the laws of the Republic of Ghana')
    expect(text).toContain('support@handygrid.com')
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: '17. Governing Law, Disputes, Updates, and Contact',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Read the Privacy Policy' })).toHaveAttribute(
      'href',
      '/privacy',
    )
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
    expect(screen.getByRole('link', { name: 'Contact support' })).toHaveAttribute(
      'href',
      '/contact',
    )
    expect(document.title).toContain('Terms of Service')
    unmount()
  })

  it('renders Privacy Policy with all 9 sections and TOC links preserved', () => {
    const { unmount } = render(
      <MemoryRouter>
        <PrivacyPolicy />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Handy Grid, Anaji, Takoradi, Western Region, Ghana. Data Protection Act, 2012 (Act 843).',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('9 sections')).toBeInTheDocument()

    const sections = document.querySelectorAll('.prose section')
    expect(sections).toHaveLength(9)
    const links = tocLinks()
    expect(links).toHaveLength(9)
    links.forEach((link) => {
      const id = link.getAttribute('href').slice(1)
      const section = document.getElementById(id)
      expect(section).not.toBeNull()
      expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent(
        link.textContent,
      )
    })

    const text = document.body.textContent
    expect(text).toContain('This Privacy Policy explains how Handy Grid')
    expect(text).toContain('privacy@handygrid.com')
    expect(text).toContain('Data Protection Commission of Ghana')
    expect(
      screen.getByRole('heading', { level: 2, name: '9. Changes and Contact' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Read the Terms of Service' })).toHaveAttribute(
      'href',
      '/terms',
    )
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
    expect(screen.getByRole('link', { name: 'Contact support' })).toHaveAttribute(
      'href',
      '/contact',
    )
    expect(document.title).toContain('Privacy Policy')
    unmount()
  })
})
