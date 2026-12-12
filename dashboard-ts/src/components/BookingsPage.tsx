import React, { useMemo, useState } from 'react';
import type { BookingItem, BookingStatus } from '../types/dashboard';
import { CheckCircleIcon, MapPinIcon, StarIcon } from './Icons';

interface BookingsPageProps {
  bookings: BookingItem[];
  onCancelBooking: (bookingId: string) => void;
  onOpenNewBooking: () => void;
}

const statusFilters: ('All' | BookingStatus)[] = [
  'All',
  'Requested',
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
];

export const BookingsPage: React.FC<BookingsPageProps> = ({
  bookings,
  onCancelBooking,
  onOpenNewBooking,
}) => {
  const [filter, setFilter] = useState<'All' | BookingStatus>('All');
  const [query, setQuery] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);

  const filtered = useMemo(() => {
    return bookings.filter((item) => {
      const matchesStatus = filter === 'All' || item.status === filter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.providerCompany.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [bookings, filter, query]);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="hg-card p-3 p-md-4 d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
        <div className="d-flex flex-wrap gap-2">
          {statusFilters.map((st) => (
            <button
              key={st}
              type="button"
              className={`btn btn-sm ${
                filter === st ? 'btn-hg-navy' : 'btn-hg-outline'
              }`}
              onClick={() => setFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="d-flex gap-2">
          <input
            type="search"
            className="form-control"
            placeholder="Search bookings, ID, or provider..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ minWidth: 230 }}
          />
          <button
            type="button"
            className="btn btn-hg-navy flex-shrink-0"
            onClick={onOpenNewBooking}
          >
            + New
          </button>
        </div>
      </div>

      <div className="hg-card overflow-hidden">
        <div className="table-responsive">
          <table className="table hg-table mb-0">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Service</th>
                <th>Provider</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Estimate</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-navy-muted">
                    No bookings match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((booking) => (
                  <tr key={booking.id}>
                    <td className="fw-bold">{booking.id}</td>
                    <td>
                      <div className="fw-bold">{booking.title}</div>
                      <div className="small text-navy-muted">{booking.category}</div>
                    </td>
                    <td>
                      <div className="fw-semibold">{booking.providerCompany}</div>
                      <div className="small text-navy-muted d-flex align-items-center gap-1">
                        <span>{booking.providerName}</span>
                        <span>•</span>
                        <StarIcon size={12} />
                        <span>{booking.providerRating.toFixed(1)}</span>
                      </div>
                    </td>
                    <td>
                      <div className="fw-semibold">{booking.scheduledDate}</div>
                      <div className="small text-navy-muted">{booking.scheduledWindow}</div>
                    </td>
                    <td>
                      <span
                        className={
                          booking.status === 'In Progress' || booking.status === 'Scheduled'
                            ? 'hg-badge-solid'
                            : booking.status === 'Requested'
                            ? 'hg-badge-soft'
                            : 'hg-badge-outline'
                        }
                      >
                        {booking.status}
                      </span>
                    </td>
                    <td className="fw-bold">${booking.estimatedCost}</td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-hg-outline"
                          onClick={() => setSelectedBooking(booking)}
                        >
                          Details
                        </button>
                        {(booking.status === 'Requested' || booking.status === 'Scheduled') && (
                          <button
                            type="button"
                            className="btn btn-sm btn-hg-navy"
                            onClick={() => onCancelBooking(booking.id)}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedBooking && (
        <div className="hg-modal-backdrop" role="dialog" aria-modal="true">
          <div className="hg-modal p-4">
            <div className="d-flex justify-content-between align-items-start pb-3 mb-3 border-bottom border-navy-subtle">
              <div>
                <span className="hg-badge-solid mb-2">{selectedBooking.id}</span>
                <h3 className="h5 fw-bold mb-0">{selectedBooking.title}</h3>
                <div className="small text-navy-muted">
                  {selectedBooking.category} • {selectedBooking.providerCompany}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-hg-outline"
                onClick={() => setSelectedBooking(null)}
              >
                Close
              </button>
            </div>

            <div className="p-3 rounded-3 bg-navy-soft mb-3">
              <div className="d-flex align-items-center gap-2 small fw-semibold mb-1">
                <MapPinIcon size={15} />
                <span>{selectedBooking.addressLabel}</span>
              </div>
              <div className="small text-navy-muted">
                Scheduled: {selectedBooking.scheduledDate} ({selectedBooking.scheduledWindow})
              </div>
              <div className="small mt-2">{selectedBooking.notes}</div>
            </div>

            <h4 className="h6 fw-bold text-uppercase mb-2">Milestone Timeline</h4>
            <div className="d-flex flex-column gap-2 mb-4">
              {selectedBooking.timeline.map((step) => (
                <div
                  key={step.label}
                  className={`p-2 rounded-3 border d-flex justify-content-between align-items-center ${
                    step.completed ? 'border-navy bg-navy-soft' : 'border-navy-subtle'
                  }`}
                >
                  <span className="d-flex align-items-center gap-2 fw-semibold small">
                    <CheckCircleIcon size={14} />
                    {step.label}
                  </span>
                  <span className="small text-navy-muted">{step.time}</span>
                </div>
              ))}
            </div>

            <div className="d-flex justify-content-between align-items-center pt-3 border-top border-navy-subtle">
              <div>
                <span className="small text-navy-muted">Estimated Total: </span>
                <span className="fw-bold fs-5">${selectedBooking.estimatedCost}</span>
              </div>
              <button
                type="button"
                className="btn btn-hg-navy"
                onClick={() => setSelectedBooking(null)}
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
