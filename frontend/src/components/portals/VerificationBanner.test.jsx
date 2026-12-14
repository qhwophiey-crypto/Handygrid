import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import VerificationBanner from './VerificationBanner'

// Seam: the provider shell's verification banner (route map). Every status
// except APPROVED names the state and the next action; APPROVED has nothing
// to say. No document upload here — that is the verification slice's call.

function renderBanner(status) {
  render(
    <MemoryRouter>
      <VerificationBanner status={status} />
    </MemoryRouter>,
  )
}

describe('VerificationBanner', () => {
  it('names a pending profile and links to verification', () => {
    renderBanner('PENDING')

    expect(screen.getByText(/Verification pending/i)).toBeInTheDocument()
    expect(
      screen.getByText(/cannot book you until it is approved/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See what is needed' })).toHaveAttribute(
      'href',
      '/provider/verification',
    )
  })

  it('names a submitted profile for what it is (in review)', () => {
    renderBanner('SUBMITTED')

    expect(screen.getByText(/documents are in review/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Check the status' })).toHaveAttribute(
      'href',
      '/provider/verification',
    )
  })

  it('names a rejected submission with the resubmit action', () => {
    renderBanner('REJECTED')

    expect(screen.getByText(/was not approved/i)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Review and resubmit' }),
    ).toHaveAttribute('href', '/provider/verification')
  })

  it('stays silent when approved and for unknown statuses', () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <VerificationBanner status="APPROVED" />
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()

    rerender(
      <MemoryRouter>
        <VerificationBanner status="SOMETHING_ELSE" />
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
