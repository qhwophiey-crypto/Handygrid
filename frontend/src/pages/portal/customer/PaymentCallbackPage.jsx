import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Icon from '../../../components/common/Icon'
import {
  formatPaymentAmount,
  initializePayment,
  verifyPayment,
} from '../../../services/paymentService'

function formatTimestamp(value) {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

/**
 * Paystack hosted-checkout return page (/app/payments/callback).
 *
 * Reads ?reference= (or ?trxref=) from the URL and ALWAYS asks the backend
 * to verify with Paystack — query parameters alone are never trusted as proof
 * of payment.
 */
export default function PaymentCallbackPage() {
  const [searchParams] = useSearchParams()
  const reference = (searchParams.get('reference') || searchParams.get('trxref') || '').trim()

  const [state, setState] = useState(reference ? 'verifying' : 'missing')
  const [payment, setPayment] = useState(null)
  const [error, setError] = useState('')
  const [retrying, setRetrying] = useState(false)

  const runVerification = useCallback(
    async (signal) => {
      if (!reference) {
        setState('missing')
        return
      }
      setState('verifying')
      setError('')
      try {
        const verified = await verifyPayment(reference, { signal })
        setPayment(verified)
        setState('done')
      } catch (err) {
        if (err?.code === 'REQUEST_CANCELLED' || err?.name === 'AbortError') return
        setError(err?.message || err?.detail || 'Could not verify your payment right now.')
        setState('error')
      }
    },
    [reference],
  )

  useEffect(() => {
    const controller = new AbortController()
    runVerification(controller.signal)
    return () => controller.abort()
  }, [runVerification])

  async function handleRetryCheckout() {
    if (!payment?.bookingId || retrying) return
    setRetrying(true)
    setError('')
    try {
      const initialized = await initializePayment(payment.bookingId)
      if (!initialized?.authorizationUrl || !/^https?:\/\//i.test(initialized.authorizationUrl)) {
        setError('Paystack checkout URL was not returned. Please try again from Bookings.')
        setRetrying(false)
        return
      }
      window.location.assign(initialized.authorizationUrl)
    } catch (err) {
      setError(err?.message || err?.detail || 'Could not restart payment checkout.')
      setRetrying(false)
    }
  }

  const status = String(payment?.status || '').toUpperCase()
  const amountLabel = payment ? formatPaymentAmount(payment.amount, payment.currency) : ''

  return (
    <section className="hg-portal-page" data-testid="payment-callback-page">
      <p
        className="hg-kicker mb-1"
        style={{ color: 'var(--hg-fg-muted)', letterSpacing: '0.08em' }}
      >
        Customer payments
      </p>
      <h1
        className="mb-3"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        Payment verification
      </h1>

      <div className="hg-card p-4" style={{ maxWidth: '36rem' }}>
        {state === 'verifying' && (
          <div className="d-flex align-items-center gap-3" role="status" aria-live="polite">
            <div className="spinner-border spinner-border-sm text-primary" aria-hidden="true" />
            <div>
              <p className="fw-semibold mb-1">Confirming your payment with Paystack…</p>
              <p className="small text-muted mb-0">
                Reference: <code>{reference}</code>
              </p>
            </div>
          </div>
        )}

        {state === 'missing' && (
          <div>
            <p className="fw-semibold text-danger mb-2">
              <Icon name="exclamation-triangle" className="me-2" />
              Missing payment reference
            </p>
            <p className="small text-muted mb-3">
              This page expects a Paystack transaction reference in the URL. Return to your
              bookings to check your payment status.
            </p>
            <Link to="/app/bookings" className="btn btn-primary btn-sm">
              Back to Bookings
            </Link>
          </div>
        )}

        {state === 'error' && (
          <div role="alert">
            <p className="fw-semibold text-danger mb-2">
              <Icon name="exclamation-circle" className="me-2" />
              We could not verify this payment yet
            </p>
            <p className="small text-muted mb-3">{error}</p>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => runVerification()}
              >
                Try verifying again
              </button>
              <Link to="/app/bookings" className="btn btn-outline-secondary btn-sm">
                Back to Bookings
              </Link>
            </div>
          </div>
        )}

        {state === 'done' && status === 'SUCCESS' && (
          <div>
            <p className="fw-semibold text-success mb-2 d-flex align-items-center gap-2">
              <Icon name="check-circle-fill" />
              <span>Payment confirmed</span>
            </p>
            <p className="small text-muted mb-3">
              Your payment of <strong>{amountLabel}</strong> for Booking #{payment.bookingId} has
              been verified by Paystack.
            </p>
            <dl className="row small mb-3">
              <dt className="col-sm-4 text-muted">Reference</dt>
              <dd className="col-sm-8">
                <code>{payment.reference}</code>
              </dd>
              <dt className="col-sm-4 text-muted">Amount</dt>
              <dd className="col-sm-8 fw-semibold">{amountLabel}</dd>
              {payment.paidAt && (
                <>
                  <dt className="col-sm-4 text-muted">Paid at</dt>
                  <dd className="col-sm-8">{formatTimestamp(payment.paidAt)}</dd>
                </>
              )}
            </dl>
            <Link to="/app/bookings" className="btn btn-primary btn-sm">
              Back to Bookings
            </Link>
          </div>
        )}

        {state === 'done' && (status === 'PENDING' || status === 'INITIALIZED') && (
          <div>
            <p className="fw-semibold text-warning-emphasis mb-2 d-flex align-items-center gap-2">
              <Icon name="clock" />
              <span>Payment is still processing</span>
            </p>
            <p className="small text-muted mb-3">
              Paystack has not finalised transaction <code>{payment.reference}</code> yet. If you
              just approved a Mobile Money prompt, wait a few seconds and check again.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => runVerification()}
              >
                Check status again
              </button>
              <Link to="/app/bookings" className="btn btn-outline-secondary btn-sm">
                Back to Bookings
              </Link>
            </div>
          </div>
        )}

        {state === 'done' && (status === 'FAILED' || status === 'CANCELLED') && (
          <div>
            <p className="fw-semibold text-danger mb-2 d-flex align-items-center gap-2">
              <Icon name="x-circle-fill" />
              <span>Payment did not complete</span>
            </p>
            <p className="small text-muted mb-3">
              Transaction <code>{payment.reference}</code> ended with status{' '}
              <strong>{status}</strong>. No funds were captured for this attempt.
            </p>
            {error && (
              <p className="small text-danger mb-3" role="alert">
                {error}
              </p>
            )}
            <div className="d-flex flex-wrap gap-2">
              {payment.bookingId && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleRetryCheckout}
                  disabled={retrying}
                >
                  {retrying ? 'Opening Paystack…' : 'Try paying again'}
                </button>
              )}
              <Link to="/app/bookings" className="btn btn-outline-secondary btn-sm">
                Back to Bookings
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
