import React, { useState } from 'react';
import type { NewBookingPayload, SavedAddress, ServiceCategory } from '../types/dashboard';

interface NewBookingModalProps {
  isOpen: boolean;
  categories: ServiceCategory[];
  addresses: SavedAddress[];
  defaultCategory?: string;
  onClose: () => void;
  onSubmit: (payload: NewBookingPayload) => Promise<void>;
}

export const NewBookingModal: React.FC<NewBookingModalProps> = ({
  isOpen,
  categories,
  addresses,
  defaultCategory,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(
    defaultCategory || categories[0]?.name || ''
  );
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledWindow, setScheduledWindow] = useState('');
  const [addressLabel, setAddressLabel] = useState(addresses[0]?.label || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !category.trim() || !scheduledDate) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await onSubmit({
        title: title.trim(),
        category: category.trim(),
        serviceId: categories.find((c) => c.name === category.trim())?.serviceId,
        scheduledDate,
        scheduledWindow: scheduledWindow.trim(),
        addressLabel: addressLabel.trim(),
        notes: notes.trim(),
      });
      setTitle('');
      setNotes('');
      onClose();
    } catch {
      setErrorMsg('Unable to submit booking until the backend API (/api/v1/customer/bookings) is connected.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="hg-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-booking-title">
      <div className="hg-modal p-4">
        <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom border-navy-subtle">
          <div>
            <h2 id="new-booking-title" className="h5 fw-bold mb-0">
              Request a HandyGrid Service
            </h2>
            <small className="text-navy-muted">
              Submit a service request to your connected HandyGrid backend.
            </small>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-hg-outline"
            onClick={onClose}
            aria-label="Close modal"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          {errorMsg && (
            <div className="p-3 rounded-3 border border-navy bg-navy-soft small fw-semibold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="form-label fw-semibold" htmlFor="booking-title">
              Service Title
            </label>
            <input
              id="booking-title"
              type="text"
              className="form-control"
              placeholder="Describe the requested service"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="booking-category">
                Category
              </label>
              {categories.length > 0 ? (
                <select
                  id="booking-category"
                  className="form-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="booking-category"
                  type="text"
                  className="form-control"
                  placeholder="Enter service category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                />
              )}
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="booking-address">
                Property Address
              </label>
              {addresses.length > 0 ? (
                <select
                  id="booking-address"
                  className="form-select"
                  value={addressLabel}
                  onChange={(e) => setAddressLabel(e.target.value)}
                >
                  {addresses.map((addr) => (
                    <option key={addr.id} value={addr.label}>
                      {addr.label} ({addr.street})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="booking-address"
                  type="text"
                  className="form-control"
                  placeholder="Enter property address"
                  value={addressLabel}
                  onChange={(e) => setAddressLabel(e.target.value)}
                />
              )}
            </div>
          </div>

          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="booking-date">
                Preferred Date
              </label>
              <input
                id="booking-date"
                type="date"
                className="form-control"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="booking-window">
                Arrival Window
              </label>
              <select
                id="booking-window"
                className="form-select"
                value={scheduledWindow}
                onChange={(e) => setScheduledWindow(e.target.value)}
              >
                <option value="">Select window</option>
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
              </select>
            </div>
          </div>

          <div>
            <label className="form-label fw-semibold" htmlFor="booking-notes">
              Scope & Access Notes
            </label>
            <textarea
              id="booking-notes"
              rows={3}
              className="form-control"
              placeholder="Describe the issue, parts needed, or entry instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="d-flex justify-content-end gap-2 pt-2">
            <button
              type="button"
              className="btn btn-hg-outline"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-hg-navy"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Confirm Booking Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
