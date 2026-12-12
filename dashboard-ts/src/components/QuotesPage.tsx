import React from 'react';
import type { ProviderQuote } from '../types/dashboard';
import { StarIcon } from './Icons';

interface QuotesPageProps {
  quotes: ProviderQuote[];
  onAcceptQuote: (quoteId: string) => void;
  onDeclineQuote: (quoteId: string) => void;
}

export const QuotesPage: React.FC<QuotesPageProps> = ({
  quotes,
  onAcceptQuote,
  onDeclineQuote,
}) => {
  const pendingCount = quotes.filter((q) => q.status === 'Pending').length;

  return (
    <div className="d-flex flex-column gap-4">
      <div className="hg-card p-4 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2">
        <div>
          <h2 className="h5 fw-bold mb-1">Provider Quotes & Estimates</h2>
          <p className="mb-0 text-navy-muted">
            Compare itemized labor and materials from verified HandyGrid pros.
          </p>
        </div>
        {pendingCount > 0 && (
          <span className="hg-badge-solid align-self-start align-self-md-center">
            {pendingCount} Pending
          </span>
        )}
      </div>

      {quotes.length === 0 ? (
        <div className="hg-card p-5 text-center text-navy-muted">
          No provider quotes yet. Quotes will appear here once your backend is linked.
        </div>
      ) : (
        <div className="row g-4">
          {quotes.map((quote) => (
            <div key={quote.id} className="col-lg-6">
              <div className="hg-card p-4 h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                    <div>
                      <span className="hg-badge-soft mb-2">{quote.category}</span>
                      <h3 className="h5 fw-bold mb-1">{quote.bookingTitle}</h3>
                      <div className="small text-navy-muted d-flex align-items-center gap-1">
                        <span className="fw-semibold">{quote.providerCompany}</span>
                        <span>({quote.providerName})</span>
                        <span>•</span>
                        <StarIcon size={13} />
                        <span>
                          {quote.providerRating.toFixed(1)} ({quote.completedJobs} jobs)
                        </span>
                      </div>
                    </div>

                    <span
                      className={
                        quote.status === 'Accepted'
                          ? 'hg-badge-solid'
                          : quote.status === 'Pending'
                          ? 'hg-badge-outline'
                          : 'hg-badge-soft'
                      }
                    >
                      {quote.status}
                    </span>
                  </div>

                  <p className="small mb-3">{quote.scopeSummary}</p>

                  <div className="p-3 rounded-3 bg-navy-soft mb-3">
                    <div className="d-flex justify-content-between small mb-1">
                      <span>Labor</span>
                      <span className="fw-semibold">${quote.laborAmount}</span>
                    </div>
                    <div className="d-flex justify-content-between small mb-2">
                      <span>Materials & Hardware</span>
                      <span className="fw-semibold">${quote.materialsAmount}</span>
                    </div>
                    <div className="d-flex justify-content-between pt-2 border-top border-navy-subtle fw-bold">
                      <span>Total Quote</span>
                      <span>${quote.totalAmount}</span>
                    </div>
                  </div>
                </div>

                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2 border-top border-navy-subtle">
                  <div className="small text-navy-muted">
                    Earliest slot: <strong className="text-reset">{quote.earliestSlot}</strong>
                  </div>

                  {quote.status === 'Pending' ? (
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-hg-outline"
                        onClick={() => onDeclineQuote(quote.id)}
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-hg-navy"
                        onClick={() => onAcceptQuote(quote.id)}
                      >
                        Accept & Schedule
                      </button>
                    </div>
                  ) : (
                    <span className="small fw-bold">
                      {quote.status === 'Accepted' ? 'Scheduled in Bookings' : 'Quote Declined'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
