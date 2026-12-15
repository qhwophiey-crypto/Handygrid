import React, { useState } from 'react';
import type { PaymentRecord } from '../types/dashboard';

interface PaymentsPageProps {
  payments: PaymentRecord[];
}

export const PaymentsPage: React.FC<PaymentsPageProps> = ({ payments }) => {
  const [selectedInvoice, setSelectedInvoice] = useState<PaymentRecord | null>(null);

  const totalPaid = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amount, 0);
  const totalPending = payments
    .filter((p) => p.status === 'Pending')
    .reduce((sum, p) => sum + p.amount, 0);

  const latestMethod = payments[0]?.method || 'Not linked';

  return (
    <div className="d-flex flex-column gap-4">
      <div className="row g-3">
        <div className="col-md-4">
          <div className="hg-card-navy p-4 h-100">
            <div className="small text-white-muted fw-semibold">Total Paid</div>
            <div className="fs-2 fw-bold text-white mt-1">
              {payments.length > 0 ? `$${totalPaid.toLocaleString()}` : 'N/A'}
            </div>
            <div className="small text-white-muted mt-2">
              Protected by HandyGrid Escrowed Checkout
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="hg-card p-4 h-100">
            <div className="small text-navy-muted fw-semibold">Active Authorizations</div>
            <div className="fs-2 fw-bold mt-1">
              {payments.length > 0 ? `$${totalPending.toLocaleString()}` : 'N/A'}
            </div>
            <div className="small text-navy-muted mt-2">
              Released only after you approve job completion
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="hg-card p-4 h-100">
            <div className="small text-navy-muted fw-semibold">Primary Payment Method</div>
            <div className="fs-5 fw-bold mt-1">{latestMethod}</div>
            <div className="small text-navy-muted mt-2">
              {payments.length > 0
                ? 'Synced from billing profile'
                : 'Connect backend billing to manage cards'}
            </div>
          </div>
        </div>
      </div>

      <div className="hg-card overflow-hidden">
        <div className="table-responsive">
          <table className="table hg-table mb-0">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Service</th>
                <th>Provider</th>
                <th>Date</th>
                <th>Method</th>
                <th>Status</th>
                <th>Amount</th>
                <th className="text-end">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-navy-muted">
                    No invoices or payment records yet.
                  </td>
                </tr>
              ) : (
                payments.map((record) => (
                  <tr key={record.id}>
                    <td className="fw-bold">{record.invoiceNumber}</td>
                    <td>
                      <div className="fw-bold">{record.serviceTitle}</div>
                      <div className="small text-navy-muted">Booking {record.bookingId}</div>
                    </td>
                    <td>{record.providerCompany}</td>
                    <td>{record.date}</td>
                    <td>{record.method}</td>
                    <td>
                      <span
                        className={
                          record.status === 'Paid' ? 'hg-badge-solid' : 'hg-badge-outline'
                        }
                      >
                        {record.status}
                      </span>
                    </td>
                    <td className="fw-bold">${record.amount}</td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-hg-outline"
                        onClick={() => setSelectedInvoice(record)}
                      >
                        View Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedInvoice && (
        <div className="hg-modal-backdrop" role="dialog" aria-modal="true">
          <div className="hg-modal p-4">
            <div className="d-flex justify-content-between align-items-start pb-3 mb-3 border-bottom border-navy-subtle">
              <div>
                <div className="fw-bold fs-5">HandyGrid Official Receipt</div>
                <div className="small text-navy-muted">{selectedInvoice.invoiceNumber}</div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-hg-outline"
                onClick={() => setSelectedInvoice(null)}
              >
                Close
              </button>
            </div>

            <div className="p-3 rounded-3 bg-navy-soft mb-3 d-flex flex-column gap-2">
              <div className="d-flex justify-content-between small">
                <span>Service</span>
                <strong>{selectedInvoice.serviceTitle}</strong>
              </div>
              <div className="d-flex justify-content-between small">
                <span>Provider</span>
                <strong>{selectedInvoice.providerCompany}</strong>
              </div>
              <div className="d-flex justify-content-between small">
                <span>Booking Reference</span>
                <strong>{selectedInvoice.bookingId}</strong>
              </div>
              <div className="d-flex justify-content-between small">
                <span>Date</span>
                <strong>{selectedInvoice.date}</strong>
              </div>
              <div className="d-flex justify-content-between small">
                <span>Payment Method</span>
                <strong>{selectedInvoice.method}</strong>
              </div>
              <div className="d-flex justify-content-between pt-2 border-top border-navy-subtle">
                <span className="fw-bold">Total</span>
                <span className="fw-bold fs-5">${selectedInvoice.amount.toFixed(2)}</span>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-hg-outline"
                onClick={() => window.print()}
              >
                Print Receipt
              </button>
              <button
                type="button"
                className="btn btn-hg-navy"
                onClick={() => setSelectedInvoice(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
