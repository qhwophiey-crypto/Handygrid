import { useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import useCountUp from '../../../hooks/useCountUp'
import Icon from '../../../components/common/Icon'
import { formatCedis } from '../../../utils/format'
import { INITIAL_TRANSACTIONS } from '../../../data/providerDashboardData'

// Spotlight hover (app.scss .hg-spot): publish the pointer position on
// the card as --spot-x / --spot-y for the radial glow.
function handleSpotMove(event) {
  const card = event.currentTarget
  const bounds = card.getBoundingClientRect()
  card.style.setProperty(
    '--spot-x',
    `${(((event.clientX - bounds.left) / bounds.width) * 100).toFixed(1)}%`,
  )
  card.style.setProperty(
    '--spot-y',
    `${(((event.clientY - bounds.top) / bounds.height) * 100).toFixed(1)}%`,
  )
}

export default function EarningsPage() {
  usePageMeta({
    title: 'Provider Earnings — HANDY GRID',
    description: 'Track payouts, escrow balance, and commission history.',
  })

  const [transactions, setTransactions] = useState(INITIAL_TRANSACTIONS)
  const [payoutMethod, setPayoutMethod] = useState('MTN Mobile Money (024 ••• 4567)')
  const [payoutSuccess, setPayoutSuccess] = useState(false)

  const paidTotal = transactions
    .filter((t) => t.status === 'PAID')
    .reduce((sum, t) => sum + t.net, 0)
  const escrowTotal = transactions
    .filter((t) => t.status === 'IN_ESCROW')
    .reduce((sum, t) => sum + t.net, 0)
  const commissionTotal = transactions.reduce((sum, t) => sum + t.commission, 0)

  // Count-up on the headline totals (reduced motion: final value at once).
  const displayedPaid = useCountUp(paidTotal)
  const displayedEscrow = useCountUp(escrowTotal)
  const displayedCommission = useCountUp(commissionTotal)

  const handleRequestPayout = () => {
    setPayoutSuccess(true)
    setTransactions((prev) =>
      prev.map((tx) => (tx.status === 'IN_ESCROW' ? { ...tx, status: 'PAID' } : tx)),
    )
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="hg-provider-stat-grid">
        <div className="hg-provider-stat hg-spot"
          onMouseMove={handleSpotMove}>
          <span className="hg-provider-stat-icon is-success">
            <Icon name="cash-stack" />
          </span>
          <div>
            <p className="hg-provider-stat-label">Paid out</p>
            <p className="hg-provider-stat-value">
              <span aria-hidden="true">{formatCedis(displayedPaid)}</span>
              <span className="visually-hidden">{formatCedis(paidTotal)}</span>
            </p>
            <p className="hg-provider-stat-hint">Settled to your payout account</p>
          </div>
        </div>

        <div className="hg-provider-stat hg-spot"
          onMouseMove={handleSpotMove}>
          <span className="hg-provider-stat-icon is-warning">
            <Icon name="hourglass-split" />
          </span>
          <div>
            <p className="hg-provider-stat-label">Pending in escrow</p>
            <p className="hg-provider-stat-value">
              <span aria-hidden="true">{formatCedis(displayedEscrow)}</span>
              <span className="visually-hidden">{formatCedis(escrowTotal)}</span>
            </p>
            <p className="hg-provider-stat-hint">Released upon job completion</p>
          </div>
        </div>

        <div className="hg-provider-stat hg-spot"
          onMouseMove={handleSpotMove}>
          <span className="hg-provider-stat-icon is-brand">
            <Icon name="percent" />
          </span>
          <div>
            <p className="hg-provider-stat-label">Platform fee (10%)</p>
            <p className="hg-provider-stat-value">
              <span aria-hidden="true">{formatCedis(displayedCommission)}</span>
              <span className="visually-hidden">{formatCedis(commissionTotal)}</span>
            </p>
            <p className="hg-provider-stat-hint">Covers payment & dispute protection</p>
          </div>
        </div>
      </div>

      <section className="hg-provider-panel d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h2 className="h6 fw-bold mb-1">Payout destination</h2>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <select
              className="form-select form-select-sm"
              style={{ maxWidth: 320 }}
              value={payoutMethod}
              onChange={(e) => setPayoutMethod(e.target.value)}
              aria-label="Payout destination"
            >
              <option>MTN Mobile Money (024 ••• 4567)</option>
              <option>Telecel Cash (020 ••• 1190)</option>
              <option>GCB Bank Takoradi (•••• 8821)</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={escrowTotal === 0}
          onClick={handleRequestPayout}
        >
          Release & request payout
        </button>
      </section>

      {payoutSuccess && (
        <div className="alert alert-success py-2 small mb-0" role="status">
          <Icon name="check-circle" className="me-2" />
          Payout request submitted to {payoutMethod}.
        </div>
      )}

      <section className="hg-provider-panel">
        <h2 className="h5 fw-bold mb-3">Transaction & payout history</h2>
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>Date</th>
                <th>Booking</th>
                <th>Gross</th>
                <th>Fee</th>
                <th>Net payout</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="small text-secondary">{tx.date}</td>
                  <td>
                    <div className="fw-semibold">{tx.description}</div>
                    <div className="small text-secondary">
                      {tx.id} · {tx.bookingId}
                    </div>
                  </td>
                  <td className="tabular-nums">{formatCedis(tx.gross)}</td>
                  <td className="tabular-nums text-secondary">-{formatCedis(tx.commission)}</td>
                  <td className="fw-bold tabular-nums">{formatCedis(tx.net)}</td>
                  <td>
                    <span
                      className={`hg-provider-pill ${
                        tx.status === 'PAID' ? 'is-completed' : 'is-pending'
                      }`}
                    >
                      {tx.status === 'PAID' ? 'Paid' : 'In escrow'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
