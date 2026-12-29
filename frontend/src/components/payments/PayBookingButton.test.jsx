import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PayBookingButton from './PayBookingButton'

vi.mock('../../services/paymentService', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    initializePayment: vi.fn(),
  }
})

import { initializePayment } from '../../services/paymentService'

describe('PayBookingButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('initializes Paystack checkout and redirects for a CONFIRMED unpaid booking', async () => {
    const user = userEvent.setup()
    const onRedirect = vi.fn()
    initializePayment.mockResolvedValue({
      paymentId: 14,
      reference: 'hg_ref_1',
      authorizationUrl: 'https://checkout.paystack.com/xyz',
      amount: '180.00',
      currency: 'GHS',
    })

    render(
      <PayBookingButton
        booking={{ id: 42, status: 'CONFIRMED', quotedAmount: '180.00', currency: 'GHS' }}
        onRedirect={onRedirect}
      />,
    )

    await user.click(screen.getByTestId('pay-with-paystack-btn'))

    expect(initializePayment).toHaveBeenCalledWith(42)
    expect(onRedirect).toHaveBeenCalledWith('https://checkout.paystack.com/xyz')
  })

  it('shows Paid badge and hides pay button when payment already succeeded', () => {
    render(
      <PayBookingButton
        booking={{ id: 42, status: 'CONFIRMED', quotedAmount: '180.00', currency: 'GHS' }}
        payment={{ id: 14, bookingId: 42, status: 'SUCCESS', amount: '180.00', currency: 'GHS' }}
      />,
    )

    expect(screen.getByTestId('payment-status-badge')).toHaveTextContent(/Paid/i)
    expect(screen.queryByTestId('pay-with-paystack-btn')).not.toBeInTheDocument()
  })

  it('hides pay button when booking is still PENDING provider approval', () => {
    render(
      <PayBookingButton
        booking={{ id: 42, status: 'PENDING', quotedAmount: '180.00', currency: 'GHS' }}
      />,
    )

    expect(screen.queryByTestId('pay-with-paystack-btn')).not.toBeInTheDocument()
  })
})
