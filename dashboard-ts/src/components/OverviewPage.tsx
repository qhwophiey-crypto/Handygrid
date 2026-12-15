import React from 'react';
import { Link } from 'react-router-dom';
import type {
  BookingItem,
  CustomerProfile,
  PaymentRecord,
  ProviderQuote,
  ServiceCategory,
} from '../types/dashboard';
import {
  CalendarIcon,
  CardIcon,
  CheckCircleIcon,
  FileTextIcon,
  MapPinIcon,
  StarIcon,
  WrenchIcon,
} from './Icons';

interface OverviewPageProps {
  profile: CustomerProfile;
  categories: ServiceCategory[];
  bookings: BookingItem[];
  quotes: ProviderQuote[];
  payments: PaymentRecord[];
  onQuickBookCategory: (categoryName: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  profile,
  categories,
  bookings,
  quotes,
  payments,
  onQuickBookCategory,
}) => {
  const activeBookings = bookings.filter(
    (b) => b.status === 'In Progress' || b.status === 'Scheduled' || b.status === 'Requested'
  );
  const completedCount = bookings.filter((b) => b.status === 'Completed').length;
  const pendingQuotes = quotes.filter((q) => q.status === 'Pending');
  const paidPayments = payments.filter((p) => p.status === 'Paid');
  const totalSpent = paidPayments.reduce((sum, p) => sum + p.amount, 0);

  const featuredActive = activeBookings[0];

  return (
    <div className="d-flex flex-column gap-4">
      {/* Navy Welcome Banner */}
      <section className="hg-card-navy p-4 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
        <div>
          <span className="hg-badge-outline mb-2">
            {profile.tier.trim() || 'HandyGrid Customer Portal'}
          </span>
          <h2 className="h4 fw-bold mb-1 text-white">
            Your Home Services, Coordinated in One Place
          </h2>
          <p className="mb-0 text-white-muted">
            Track live technician progress, compare vetted provider quotes, and manage invoices effortlessly.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/customers/bookings" className="btn btn-hg-white">
            View All Bookings
          </Link>
          <Link
            to="/customers/quotes"
            className="btn btn-outline-light fw-semibold"
            style={{ borderRadius: 10 }}
          >
            Review Quotes{pendingQuotes.length > 0 ? ` (${pendingQuotes.length})` : ''}
          </Link>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <div className="hg-card p-3 h-100 d-flex align-items-center gap-3">
            <span className="hg-kpi-icon">
              <CalendarIcon size={20} />
            </span>
            <div>
              <div className="small text-navy-muted fw-semibold">Active Bookings</div>
              <div className="fs-3 fw-bold lh-sm">
                {bookings.length > 0 ? activeBookings.length : 'N/A'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="hg-card p-3 h-100 d-flex align-items-center gap-3">
            <span className="hg-kpi-icon">
              <FileTextIcon size={20} />
            </span>
            <div>
              <div className="small text-navy-muted fw-semibold">Pending Quotes</div>
              <div className="fs-3 fw-bold lh-sm">
                {quotes.length > 0 ? pendingQuotes.length : 'N/A'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="hg-card p-3 h-100 d-flex align-items-center gap-3">
            <span className="hg-kpi-icon">
              <CheckCircleIcon size={20} />
            </span>
            <div>
              <div className="small text-navy-muted fw-semibold">Completed Jobs</div>
              <div className="fs-3 fw-bold lh-sm">
                {bookings.length > 0 ? completedCount : 'N/A'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="hg-card p-3 h-100 d-flex align-items-center gap-3">
            <span className="hg-kpi-icon">
              <CardIcon size={20} />
            </span>
            <div>
              <div className="small text-navy-muted fw-semibold">Total Paid</div>
              <div className="fs-3 fw-bold lh-sm">
                {payments.length > 0 ? `$${totalSpent.toLocaleString()}` : 'N/A'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Job Tracker & Service Categories */}
      <section className="row g-4">
        <div className="col-lg-7">
          <div className="hg-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h3 className="h6 fw-bold text-uppercase mb-0">Live Active Job Tracker</h3>
                {featuredActive && (
                  <span className="hg-badge-solid">{featuredActive.status}</span>
                )}
              </div>

              {featuredActive ? (
                <>
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                    <div>
                      <div className="fs-5 fw-bold">{featuredActive.title}</div>
                      <div className="small text-navy-muted">
                        Ref #{featuredActive.id} • {featuredActive.providerCompany} ({featuredActive.providerName})
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="fw-bold fs-5">${featuredActive.estimatedCost}</div>
                      <div className="small text-navy-muted">Estimated Total</div>
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="d-flex justify-content-between small fw-semibold mb-1">
                      <span>Job Progress</span>
                      <span>{featuredActive.progressPercent}%</span>
                    </div>
                    <div className="hg-progress">
                      <div
                        className="hg-progress-bar"
                        style={{ width: `${featuredActive.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="row g-2 mb-3">
                    {featuredActive.timeline.map((step) => (
                      <div key={step.label} className="col-sm-6">
                        <div
                          className={`p-2 rounded-3 border ${
                            step.completed
                              ? 'border-navy bg-navy-soft'
                              : 'border-navy-subtle bg-white'
                          }`}
                        >
                          <div className="d-flex align-items-center gap-2 small fw-bold">
                            <CheckCircleIcon size={14} />
                            <span>{step.label}</span>
                          </div>
                          <div className="small text-navy-muted mt-1">{step.time}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="p-4 rounded-3 border border-navy-subtle text-center text-navy-muted">
                  No active jobs yet. Data will populate once your backend is linked or a booking is created.
                </div>
              )}
            </div>

            {featuredActive && (
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3 border-top border-navy-subtle">
                <div className="small d-flex align-items-center gap-2">
                  <MapPinIcon size={15} />
                  <span>
                    {featuredActive.addressLabel} • {featuredActive.scheduledDate} ({featuredActive.scheduledWindow})
                  </span>
                </div>
                <Link to="/customers/messages" className="btn btn-sm btn-hg-outline">
                  Message Technician
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-5">
          <div className="hg-card p-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h3 className="h6 fw-bold text-uppercase mb-0">Service Categories</h3>
              <WrenchIcon size={18} />
            </div>
            {categories.length === 0 ? (
              <div className="p-4 rounded-3 border border-navy-subtle text-center text-navy-muted">
                No service categories loaded yet. Link your backend API to display available services.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-3 rounded-3 border border-navy-subtle d-flex align-items-center justify-content-between gap-3"
                  >
                    <div>
                      <div className="fw-bold">{cat.name}</div>
                      <div className="small text-navy-muted">{cat.description}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-hg-navy flex-shrink-0"
                      onClick={() => onQuickBookCategory(cat.name)}
                    >
                      Book
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Upcoming Schedule & Pending Quotes Preview */}
      <section className="row g-4">
        <div className="col-lg-6">
          <div className="hg-card p-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h3 className="h6 fw-bold text-uppercase mb-0">Upcoming & Recent Bookings</h3>
              <Link to="/customers/bookings" className="small fw-bold text-decoration-none">
                See all →
              </Link>
            </div>
            {bookings.length === 0 ? (
              <div className="p-3 rounded-3 border border-navy-subtle text-navy-muted">
                No bookings yet.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {bookings.slice(0, 3).map((booking) => (
                  <div
                    key={booking.id}
                    className="p-3 rounded-3 border border-navy-subtle d-flex justify-content-between align-items-center gap-2"
                  >
                    <div>
                      <div className="fw-bold">{booking.title}</div>
                      <div className="small text-navy-muted">
                        {booking.providerCompany} • {booking.scheduledDate}
                      </div>
                    </div>
                    <span
                      className={
                        booking.status === 'In Progress' || booking.status === 'Scheduled'
                          ? 'hg-badge-solid'
                          : 'hg-badge-outline'
                      }
                    >
                      {booking.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="hg-card p-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h3 className="h6 fw-bold text-uppercase mb-0">Quotes Awaiting Review</h3>
              <Link to="/customers/quotes" className="small fw-bold text-decoration-none">
                Compare →
              </Link>
            </div>
            {pendingQuotes.length === 0 ? (
              <div className="p-3 rounded-3 border border-navy-subtle text-navy-muted">
                No pending quotes yet.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {pendingQuotes.slice(0, 3).map((quote) => (
                  <div
                    key={quote.id}
                    className="p-3 rounded-3 border border-navy-subtle d-flex justify-content-between align-items-center gap-2"
                  >
                    <div>
                      <div className="fw-bold">{quote.bookingTitle}</div>
                      <div className="small text-navy-muted d-flex align-items-center gap-1">
                        <span>{quote.providerCompany}</span>
                        <span>•</span>
                        <StarIcon size={12} />
                        <span>{quote.providerRating.toFixed(1)}</span>
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="fw-bold">${quote.totalAmount}</div>
                      <div className="small text-navy-muted">Valid {quote.validUntil}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
