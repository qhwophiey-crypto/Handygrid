import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import PaymentCallbackPage from './PaymentCallbackPage'

vi.mock('../../../services/paymentService', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    verifyPayment: vi.fn(),
    initializePayment: vi.fn(),
  }
})

import { verifyPayment } from '../../../services/paymentService'

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/app/payments/callback" element={<PaymentCallbackPage />} />
        <Route path="/app/bookings" element={<div>Bookings destination</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PaymentCallbackPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('verifies reference with backend and displays confirmation on SUCCESS', async () => {
    verifyPayment.mockResolvedValue({
      id: 14,
      bookingId: 42,
      status: 'SUCCESS',
      amount: '180.00',
      currency: 'GHS',
      reference: 'hg_abc123',
      paidAt: '2026-12-28T10:15:00',
      createdAt: '2026-12-28T10:14:00',
    })

    renderAt('/app/payments/callback?reference=hg_abc123')

    expect(await screen.findByText(/Payment confirmed/i)).toBeInTheDocument()
    expect(verifyPayment).toHaveBeenCalledWith('hg_abc123', expect.any(Object))
    expect(screen.getByText('hg_abc123')).toBeInTheDocument()
  })

  it('accepts trxref fallback query param and shows processing state on PENDING', async () => {
    verifyPayment.mockResolvedValue({
      id: 14,
      bookingId: 42,
      status: 'PENDING',
      amount: '180.00',
      currency: 'GHS',
      reference: 'hg_pending_9',
      paidAt: null,
      createdAt: '2026-12-28T10:14:00',
    })

    renderAt('/app/payments/callback?trxref=hg_pending_9')

    expect(await screen.findByText(/Payment is still processing/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Check status again/i })).toBeInTheDocument()
  })

  it('shows missing reference message when URL has no reference param', () => {
    renderAt('/app/payments/callback')

    expect(screen.getByText(/Missing payment reference/i)).toBeInTheDocument()
    expect(verifyPayment).not.toHaveBeenCalled()
  })
})
