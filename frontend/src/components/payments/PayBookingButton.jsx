import { useState } from 'react'
import Icon from '../common/Icon'
import {
  formatPaymentAmount,
  initializePayment,
  isBookingPayable,
} from '../../services/paymentService'

const PAYMENT_BADGE = {
  SUCCESS: { label: 'Paid', className: 'bg-success-subtle text-success-emphasis border border-success-subtle', icon: 'check-circle-fill' },
  PENDING: { label: 'Payment pending', className: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle', icon: 'clock' },
  INITIALIZED: { label: 'Checkout started', className: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle', icon: 'clock' },
  FAILED: { label: 'Payment failed', className: 'bg-danger-subtle text-danger-emphasis border border-danger-subtle', icon: 'x-circle' },
  CANCELLED: { label: 'Payment cancelled', className: 'bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle', icon: 'slash-circle' },
  REFUNDED: { label: 'Refunded', className: 'bg-info-subtle text-info-emphasis border border-info-subtle', icon: 'arrow-counterclockwise' },
  PARTIALLY_REFUNDED: { label: 'Partially refunded', className: 'bg-info-subtle text-info-emphasis border border-info-subtle', icon: 'arrow-counterclockwise' },
}

function defaultRedirect(url) {
  window.location.assign(url)
}

/**
 * Reusable Paystack payment action + status pill for a customer booking.
 *
 * @param {object} props
 * @param {{ id: number, status: string, finalAmount?: number|string|null, quotedAmount?: number|string|null, currency?: string }} props.booking
 * @param {import('../../services/paymentService').PaymentView | null} [props.payment]
 * @param {(url: string) => void} [props.onRedirect] Override for testing redirects.
 */
export default function PayBookingButton({
  booking,
  payment = null,
  onRedirect = defaultRedirect,
}) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const statusKey = String(payment?.status || '').toUpperCase()
  const badge = PAYMENT_BADGE[statusKey] || null
  const payable = isBookingPayable(booking, payment)
  const rawAmount = booking?.finalAmount ?? booking?.quotedAmount ?? payment?.amount
  const currency = booking?.currency || payment?.currency || 'GHS'
  const amountLabel = formatPaymentAmount(rawAmount, currency)

  async function handlePay() {
    if (submitting || !booking?.id) return
    setSubmitting(true)
    setError('')
    try {
      const initialized = await initializePayment(booking.id)
      const url = initialized?.authorizationUrl
      if (!url || !/^https?:\/\//i.test(url)) {
        setError('Paystack checkout URL was not returned. Please try again.')
        setSubmitting(false)
        return
      }
      onRedirect(url)
    } catch (err) {
      setError(err?.message || err?.detail || 'Could not start Paystack checkout. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <div className="d-flex flex-column align-items-start gap-2">
      <div className="d-flex flex-wrap align-items-center gap-2">
        {badge && (
          <span
            className={`badge rounded-pill d-inline-flex align-items-center gap-1 px-2 py-1 fw-medium ${badge.className}`}
            data-testid="payment-status-badge"
          >
            <Icon name={badge.icon} />
            <span>
              {badge.label}
              {statusKey === 'SUCCESS' && amountLabel ? ` · ${amountLabel}` : ''}
            </span>
          </span>
        )}

        {payable && (
          <button
            type="button"
            className="btn btn-primary btn-sm d-inline-flex align-items-center gap-2"
            onClick={handlePay}
            disabled={submitting}
            data-testid="pay-with-paystack-btn"
          >
            <Icon name="credit-card" />
            <span>
              {submitting
                ? 'Redirecting to Paystack…'
                : statusKey === 'PENDING' || statusKey === 'INITIALIZED'
                  ? `Continue payment${amountLabel ? ` (${amountLabel})` : ''}`
                  : statusKey === 'FAILED' || statusKey === 'CANCELLED'
                    ? `Retry payment${amountLabel ? ` (${amountLabel})` : ''}`
                    : `Pay with Paystack${amountLabel ? ` (${amountLabel})` : ''}`}
            </span>
          </button>
        )}
      </div>

      {error && (
        <p className="small text-danger mb-0" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
