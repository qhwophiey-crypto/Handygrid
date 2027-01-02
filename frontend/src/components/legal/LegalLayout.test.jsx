import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LegalLayout from './LegalLayout'

const SECTIONS = [
  { id: 'first', title: '1. First' },
  { id: 'second', title: '2. Second' },
]

const originalScrollIntoView = Element.prototype.scrollIntoView

function renderLayout(initialEntry = '/terms') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LegalLayout
        eyebrow="Legal"
        title="Terms of Service"
        subtitle="Handy Grid, Anaji, Takoradi, Western Region, Ghana. Governed by the laws of Ghana."
        sections={SECTIONS}
        otherDocument={{
          title: 'Privacy Policy',
          description: 'See how we collect, use, share, and protect personal data.',
          to: '/privacy',
          cta: 'Read the Privacy Policy',
        }}
      >
        <article className="prose">
          <section id="first">
            <h2>1. First</h2>
            <p>First content.</p>
          </section>
          <section id="second">
            <h2>2. Second</h2>
            <p>Second content.</p>
          </section>
        </article>
      </LegalLayout>
    </MemoryRouter>,
  )
}

afterEach(() => {
  if (originalScrollIntoView === undefined) delete Element.prototype.scrollIntoView
  else Element.prototype.scrollIntoView = originalScrollIntoView
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('LegalLayout', () => {
  it('renders the legal hero, TOC, children, cross card, progress, and footer actions', () => {
    renderLayout()

    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument()
    expect(screen.getByText('Legal')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Handy Grid, Anaji, Takoradi, Western Region, Ghana. Governed by the laws of Ghana.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('2 sections')).toBeInTheDocument()

    const toc = screen.getByRole('navigation', { name: 'On this page' })
    expect(within(toc).getByText('On this page')).toBeInTheDocument()
    const links = within(toc).getAllByRole('link')
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveTextContent('1. First')
    expect(links[0]).toHaveAttribute('href', '#first')
    expect(links[0]).toHaveAttribute('aria-current', 'location')
    expect(links[1]).toHaveTextContent('2. Second')
    expect(links[1]).toHaveAttribute('href', '#second')
    expect(links[1]).not.toHaveAttribute('aria-current')

    expect(screen.getByText('First content.')).toBeInTheDocument()
    expect(screen.getByText('Second content.')).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Privacy Policy' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('See how we collect, use, share, and protect personal data.'),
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

    const progress = document.querySelector('.lp-progress')
    expect(progress).not.toBeNull()
    expect(progress).toHaveAttribute('aria-hidden', 'true')
    expect(progress.querySelector('b')).not.toBeNull()
  })

  it('tracks the active TOC section with IntersectionObserver and disconnects on unmount', () => {
    let instance
    class MockIntersectionObserver {
      constructor(callback) {
        this.callback = callback
        this.observe = vi.fn()
        this.disconnect = vi.fn()
        instance = this
      }
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)

    const { unmount } = renderLayout()
    const [firstLink, secondLink] = within(
      screen.getByRole('navigation', { name: 'On this page' }),
    ).getAllByRole('link')
    const firstSection = document.getElementById('first')
    const secondSection = document.getElementById('second')
    firstSection.getBoundingClientRect = vi.fn(() => ({ top: -120 }))
    secondSection.getBoundingClientRect = vi.fn(() => ({ top: 250 }))

    expect(instance.observe).toHaveBeenCalledTimes(2)
    expect(firstLink).toHaveAttribute('aria-current', 'location')

    act(() => {
      instance.callback([
        {
          isIntersecting: true,
          target: secondSection,
          boundingClientRect: { top: 250 },
        },
      ])
    })

    expect(secondLink).toHaveAttribute('aria-current', 'location')
    expect(firstLink).not.toHaveAttribute('aria-current')

    firstSection.getBoundingClientRect = vi.fn(() => ({ top: -120 }))
    secondSection.getBoundingClientRect = vi.fn(() => ({ top: 420 }))
    act(() => {
      instance.callback([
        {
          isIntersecting: false,
          target: secondSection,
          boundingClientRect: { top: 420 },
        },
      ])
    })

    expect(firstLink).toHaveAttribute('aria-current', 'location')
    expect(secondLink).not.toHaveAttribute('aria-current')

    unmount()
    expect(instance.disconnect).toHaveBeenCalled()
  })

  it('focuses and scrolls to a hashed section on direct load', () => {
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy

    renderLayout('/terms#second')

    const second = document.getElementById('second')
    expect(second).toHaveAttribute('tabindex', '-1')
    expect(second).toHaveFocus()
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
    expect(within(screen.getByRole('navigation', { name: 'On this page' })).getAllByRole('link')[1]).toHaveAttribute(
      'aria-current',
      'location',
    )
  })

  it('ignores a malformed hash without throwing', () => {
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy

    expect(() => renderLayout('/terms#%')).not.toThrow()
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument()
    expect(scrollSpy).not.toHaveBeenCalled()
  })
})
