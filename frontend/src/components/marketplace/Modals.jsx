/**
 * Owner: Member 3 (Customer UI), Member 4 (Provider UI) & Member 6 (Auth)
 * Purpose: Interactive modals (AuthModal, ProviderProfileModal, BookingModal,
 * ProviderApplicationModal) matching the preferred handy-grid layout and style.
 */
import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Star,
  X,
} from '../common/LucideIcons.jsx';
import {
  DEFAULT_LOCALITY,
  GHANA_LOCALITIES,
  SERVICE_CATEGORIES,
} from '../../data/marketplaceData.js';
import {
  createFullStackBooking,
  submitProviderApplication,
  submitProviderReview,
  subscribeProviderReviews,
} from '../../services/demoCatalogService.js';
import { ResilientImage } from '../common/ResilientImage.jsx';
import { useMarketplace } from '../../context/AuthContext.jsx';

function ModalBackdrop({ onClose, title, children }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="hg-modal-backdrop"
      onClick={onClose}
    >
      <div className="hg-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sticky-top bg-white border-bottom px-4 py-3 d-flex align-items-center justify-content-between gap-3">
          <h2 className="font-display h6 fw-semibold text-hg-navy text-truncate mb-0">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="btn btn-sm btn-light rounded-3 p-2 d-flex align-items-center justify-content-center"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function AuthModal({ initialMode, onClose, onSuccess }) {
  const { signInOrRegister } = useMarketplace();
  const [mode, setMode] = useState(initialMode || 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('customer');
  const [locality, setLocality] = useState('Windy Ridge, Takoradi');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address to continue.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    const user = signInOrRegister({
      fullName: mode === 'signup' ? fullName : fullName || email.split('@')[0],
      email,
      role,
      locality,
    });
    onSuccess(user);
  };

  return (
    <ModalBackdrop
      title={mode === 'login' ? 'Sign In to HANDY GRID' : 'Get Started on HANDY GRID'}
      onClose={onClose}
    >
      <div className="nav nav-pills bg-hg-soft p-1 rounded-3 mb-4">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError('');
          }}
          className={`nav-link flex-fill small fw-semibold ${
            mode === 'login' ? 'bg-white text-hg-navy shadow-sm' : 'text-body'
          }`}
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setError('');
          }}
          className={`nav-link flex-fill small fw-semibold ${
            mode === 'signup' ? 'bg-white text-hg-navy shadow-sm' : 'text-body'
          }`}
        >
          Create Account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        <p className="small text-secondary lh-base mb-0">
          Sign in to manage bookings, save Takoradi service providers, and receive real-time status updates.
        </p>

        {mode === 'signup' && (
          <div>
            <label htmlFor="auth-fullname" className="form-label small fw-medium">
              Full Name
            </label>
            <input
              id="auth-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
             
              className="form-control"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="form-label small fw-medium">
            Email Address
          </label>
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
           
            className="form-control"
          />
        </div>

        {mode === 'signup' && (
          <>
            <div>
              <span className="form-label small fw-medium d-block">I want to</span>
              <div className="row g-2">
                <div className="col-6">
                  <button
                    type="button"
                    onClick={() => setRole('customer')}
                    className={`btn w-100 py-2 small fw-medium ${
                      role === 'customer'
                        ? 'border-primary bg-hg-soft text-hg-navy'
                        : 'hg-btn-outline'
                    }`}
                  >
                    Book Services
                  </button>
                </div>
                <div className="col-6">
                  <button
                    type="button"
                    onClick={() => setRole('provider')}
                    className={`btn w-100 py-2 small fw-medium ${
                      role === 'provider'
                        ? 'border-primary bg-hg-soft text-hg-navy'
                        : 'hg-btn-outline'
                    }`}
                  >
                    Offer Services
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="auth-locality" className="form-label small fw-medium">
                Your Takoradi Locality
              </label>
              <select
                id="auth-locality"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="form-select"
              >
                {GHANA_LOCALITIES.filter((l) => l !== DEFAULT_LOCALITY).map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {error && (
          <div className="alert alert-danger py-2 small mb-0" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn hg-btn-primary w-100 py-2">
          {mode === 'login' ? 'Sign In to HANDY GRID' : 'Create Account'}
        </button>
      </form>
    </ModalBackdrop>
  );
}

export function ProviderProfileModal({
  provider,
  currentUser,
  onClose,
  onBookNow,
}) {
  const [liveReviews, setLiveReviews] = useState([]);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewLocality, setReviewLocality] = useState('Anaji, Takoradi');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewStatus, setReviewStatus] = useState('');

  useEffect(() => {
    const unsub = subscribeProviderReviews(provider.id, setLiveReviews);
    return () => unsub();
  }, [provider.id]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setReviewStatus('Please sign in first to publish a review.');
      return;
    }
    if (reviewText.trim().length < 5) {
      setReviewStatus('Please enter at least 5 characters for your review.');
      return;
    }
    setSubmittingReview(true);
    setReviewStatus('');
    try {
      await submitProviderReview(currentUser, provider.id, {
        locality: reviewLocality,
        rating: reviewRating,
        comment: reviewText.trim(),
      });
      setReviewText('');
      setReviewStatus('Your verified review has been saved.');
    } catch {
      setReviewStatus('Could not save review right now.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <ModalBackdrop title={`${provider.name}: ${provider.category}`} onClose={onClose}>
      <div className="d-flex flex-column flex-sm-row gap-3 align-items-start">
        <div className="rounded-4 overflow-hidden bg-hg-soft flex-shrink-0 hg-avatar-lg">
          <ResilientImage
            src={provider.image}
            alt={provider.name}
            initials={provider.initials}
            className="w-100 h-100 object-fit-cover"
          />
        </div>

        <div className="flex-grow-1 min-w-0">
          <div className="small text-hg-blue fw-semibold d-inline-flex align-items-center gap-1">
            <BadgeCheck size={16} aria-hidden="true" />
            <span>{provider.verifiedId}</span>
          </div>
          <h3 className="mt-1 font-display h5 fw-bold text-hg-navy mb-1">
            {provider.name}
          </h3>
          <div className="d-flex flex-wrap align-items-center gap-2 small text-secondary tabular-nums">
            <span className="d-inline-flex align-items-center gap-1">
              <MapPin size={14} className="text-hg-blue" aria-hidden="true" />
              {provider.locality}
            </span>
            <span>·</span>
            <span className="d-inline-flex align-items-center gap-1 text-hg-navy fw-semibold">
              <Star size={14} fill="var(--hg-primary)" color="var(--hg-primary)" aria-hidden="true" />
              {provider.rating.toFixed(1)} ({provider.reviewCount + liveReviews.length} reviews)
            </span>
            <span>·</span>
            <span>{provider.completedJobs} completed jobs</span>
          </div>
          <p className="mt-2 d-inline-flex align-items-center gap-1 small text-secondary mb-0">
            <Clock size={14} className="text-hg-blue" aria-hidden="true" />
            <span>
              {provider.responseTime} · Languages: {provider.languages.join(', ')}
            </span>
          </p>
        </div>
      </div>

      <p className="mt-4 small text-body lh-base">{provider.bio}</p>

      <div className="mt-4">
        <h4 className="font-display small fw-semibold text-hg-navy mb-2">
          Available Services
        </h4>
        <ul className="list-group rounded-3">
          {provider.servicesMenu.map((item) => (
            <li
              key={item.service}
              className="list-group-item d-flex align-items-center justify-content-between gap-3 small py-2"
            >
              <span className="fw-medium text-hg-navy">{item.service}</span>
              <span className="text-secondary tabular-nums flex-shrink-0">{item.duration}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <h4 className="font-display small fw-semibold text-hg-navy mb-2">
          Verified Customer Reviews
        </h4>
        <div className="d-flex flex-column gap-2">
          {liveReviews.map((review) => (
            <div key={review.id} className="p-3 rounded-3 bg-hg-soft border border-hg-blue">
              <div className="d-flex align-items-center justify-content-between gap-2 small">
                <span className="fw-semibold text-hg-navy">
                  {review.authorName} · {review.locality}
                </span>
                <span className="text-hg-blue fw-semibold tabular-nums">
                  {review.rating}.0 ★
                </span>
              </div>
              <p className="mt-1 small text-body mb-0">{review.comment}</p>
            </div>
          ))}

          {provider.recentReviews.map((review) => (
            <div key={review.id} className="p-3 rounded-3 bg-hg-soft border border-hg-blue">
              <div className="d-flex align-items-center justify-content-between gap-2 small">
                <span className="fw-semibold text-hg-navy">
                  {review.author} · {review.locality}
                </span>
                <span className="text-secondary">{review.date}</span>
              </div>
              <p className="mt-1 small text-body mb-0">{review.comment}</p>
            </div>
          ))}
        </div>

        {currentUser && (
          <form onSubmit={handleReviewSubmit} className="mt-3 p-3 rounded-3 border">
            <p className="small fw-semibold text-hg-navy mb-2">Leave a Review</p>
            <div className="row g-2 mb-2">
              <div className="col-6">
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  aria-label="Rating"
                  className="form-select form-select-sm"
                >
                  <option value={5}>5 Stars: Excellent</option>
                  <option value={4}>4 Stars: Good</option>
                  <option value={3}>3 Stars: Fair</option>
                </select>
              </div>
              <div className="col-6">
                <select
                  value={reviewLocality}
                  onChange={(e) => setReviewLocality(e.target.value)}
                  aria-label="Your locality"
                  className="form-select form-select-sm"
                >
                  {GHANA_LOCALITIES.filter((l) => l !== DEFAULT_LOCALITY).map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <textarea
              rows={2}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share your experience with this specialist..."
              className="form-control form-control-sm mb-2"
            />
            {reviewStatus && <p className="small text-hg-blue mb-2">{reviewStatus}</p>}
            <button
              type="submit"
              disabled={submittingReview}
              className="btn btn-sm hg-btn-primary"
            >
              {submittingReview ? 'Posting...' : 'Post Review'}
            </button>
          </form>
        )}
      </div>

      <div className="mt-4 pt-3 border-top d-flex align-items-center justify-content-between gap-3">
        <div className="small text-secondary">
          <span className="fw-semibold text-hg-navy d-block">Direct Booking</span>
          <span>{provider.responseTime}</span>
        </div>
        <button
          type="button"
          onClick={() => onBookNow(provider)}
          className="btn hg-btn-primary px-4 py-2"
        >
          Book {provider.name.split(' ')[0]} Now
        </button>
      </div>
    </ModalBackdrop>
  );
}

export function BookingModal({
  provider,
  currentUser,
  onUserSignedIn,
  onClose,
}) {
  const { signInOrRegister } = useMarketplace();
  const [selectedService, setSelectedService] = useState(
    provider.servicesMenu[0]?.service || provider.category
  );
  const [date, setDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [timeSlot, setTimeSlot] = useState('09:00 AM to 11:00 AM');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('momo');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookingRef, setBookingRef] = useState(null);
  const [availableTimeSlots, setAvailableTimeSlots] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [bookingDate, setBookingDate] = useState(date);
  
  useEffect(() => {
  const savedSchedule = localStorage.getItem('providerSchedule');

  if (!savedSchedule || !date) {
    setAvailableTimeSlots([]);
    setTimeSlot('');
    return;
  }

  const schedule = JSON.parse(savedSchedule);
  const savedBookings = JSON.parse(
  localStorage.getItem('handygrid_bookings_v1') || '[]'
);

const occupiedBookings = savedBookings.filter(
  (booking) =>
    String(booking.providerId) === String(provider.id) &&
    booking.preferredDate === date &&
    ['pending', 'accepted'].includes(booking.status)
);

setBookedSlots(occupiedBookings.map((booking) => booking.timeSlot));

  const selectedDay = new Date(`${date}T00:00:00`).toLocaleDateString(
    'en-US',
    { weekday: 'long' }
  );

  // Check whether the provider works on this day.
  if (!schedule.workingDays.includes(selectedDay)) {
    setAvailableTimeSlots([]);
    setTimeSlot('');
    return;
  }

  // Check whether the entire date is unavailable.
  if (schedule.unavailableDates.includes(date)) {
    setAvailableTimeSlots([]);
    setTimeSlot('');
    return;
  }

  const toMinutes = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const formatTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHour = hours % 12 || 12;

    return `${String(displayHour).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
  };

  const start = toMinutes(schedule.startWorkingTime);
  const end = toMinutes(schedule.endWorkingTime);

  const slots = [];

  // Generate two-hour booking slots.
  for (let time = start; time + 120 <= end; time += 120) {
    const slotEnd = time + 120;

    const isUnavailable = schedule.unavailablePeriods.some((period) => {
      if (period.date !== date) return false;

      const blockedStart = toMinutes(period.startTime);
      const blockedEnd = toMinutes(period.endTime);

      return time < blockedEnd && slotEnd > blockedStart;
    });

    const currentSlot = `${formatTime(time)} to ${formatTime(slotEnd)}`;

    const isBooked = occupiedBookings.some(
      (booking) => booking.timeSlot === currentSlot
   );

    if (!isUnavailable && !isBooked) {
      slots.push({
    value: currentSlot,
   });
  }
  }

  setAvailableTimeSlots(slots);
  setTimeSlot(slots.length > 0 ? slots[0].value : '');
     }, [date, selectedService]);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (address.trim().length < 5) {
      setError('Please enter your neighbourhood street or GhanaPost GPS address.');
      return;
    }
    if (phone.trim().length < 9) {
      setError('Please provide an active Ghanaian phone number for arrival updates.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      let activeUser = currentUser;
      if (!activeUser) {
        activeUser = signInOrRegister({
          fullName: 'Takoradi Customer',
          email: `customer.${phone.replace(/\D/g, '').slice(-4)}@handygrid.gh`,
          role: 'customer',
          locality: provider.locality,
        });
        onUserSignedIn(activeUser);
      }

      const refCode = await createFullStackBooking(activeUser, {
        provider,
        serviceName: selectedService,
        preferredDate: date,
        timeSlot,
        address: address.trim(),
        phone: phone.trim(),
        paymentMethod,
        notes: notes.trim(),
      });
      setBookingRef(refCode);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save booking. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalBackdrop title={`Book ${provider.name}`} onClose={onClose}>
      {bookingRef ? (
        <div className="text-center py-3">
          <div className="hg-icon-box mx-auto mb-3 hg-icon-lg">
            <CheckCircle2 size={28} aria-hidden="true" />
          </div>
          <h3 className="font-display h4 fw-bold text-hg-navy mb-2">
            Booking Saved & Confirmed
          </h3>
          <p className="small text-secondary mx-auto hg-max-w-sm mb-3">
            Your appointment with <span className="fw-semibold text-hg-navy">{provider.name}</span> for{' '}
            <span className="fw-medium">{selectedService}</span> is saved to your account for {date} ({timeSlot}).
          </p>
          <div className="p-3 rounded-3 bg-hg-soft border border-hg-blue small tabular-nums mb-4">
            <p className="text-secondary mb-1">Booking Reference</p>
            <p className="font-display h5 fw-bold text-hg-navy mb-1">{bookingRef}</p>
            <p className="text-body mb-0">
              Preferred Payment:{' '}
              {paymentMethod === 'momo'
                ? 'MTN Mobile Money'
                : paymentMethod === 'telecel'
                  ? 'Telecel Cash'
                  : 'Bank Card'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn hg-btn-primary px-4 py-2"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="book-service" className="form-label small fw-medium">
              Select Service
            </label>
            <select
              id="book-service"
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              className="form-select"
            >
              {provider.servicesMenu.map((item) => (
                <option key={item.service} value={item.service}>
                  {item.service} ({item.duration})
                </option>
              ))}
            </select>
          </div>

          <div className="row g-3">
            <div className="col-sm-6">
              <label htmlFor="book-date" className="form-label small fw-medium">
                Preferred Date
              </label>
              <input
                id="book-date"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="form-control"
              />
            </div>

            <div className="col-sm-6">
              <label htmlFor="book-time" className="form-label small fw-medium">
                Arrival Window
              </label>
              <select
                  id="book-time"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="form-select"
                  disabled={availableTimeSlots.length === 0}
              >
                 {availableTimeSlots.length > 0 ? (
                  availableTimeSlots.map((slot) => (
                   <option key={slot.value} value={slot.value}>
                      {slot.value}
                   </option>
                ))
              ) : (
                  <option value="">No available time slots</option>
                )}
             </select>
            </div>
          </div>

          <div>
            <label htmlFor="book-address" className="form-label small fw-medium">
              Location & GhanaPost GPS (e.g. WS-204-1892)
            </label>
            <input
              id="book-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House 14, Windy Ridge, Takoradi (WS-204-1892)"
              className="form-control"
            />
          </div>

          <div>
            <label htmlFor="book-phone" className="form-label small fw-medium">
              Contact Phone Number
            </label>
            <input
              id="book-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="024 555 0192"
              className="form-control"
            />
          </div>

          <div>
            <span className="form-label small fw-medium d-block">Escrow Payment Method</span>
            <div className="row g-2">
              {[
                { id: 'momo', label: 'MTN MoMo' },
                { id: 'telecel', label: 'Telecel Cash' },
                { id: 'card', label: 'Visa / Card' },
              ].map((method) => (
                <div key={method.id} className="col-4">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod(method.id)}
                    className={`btn w-100 py-2 small fw-semibold ${
                      paymentMethod === method.id
                        ? 'border-primary bg-hg-soft text-hg-navy'
                        : 'hg-btn-outline'
                    }`}
                  >
                    {method.label}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="book-notes" className="form-label small fw-medium">
              Job Description (Optional)
            </label>
            <textarea
              id="book-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Briefly describe the issue or special instructions..."
              className="form-control"
            />
          </div>

          {error && (
            <div className="alert alert-danger py-2 small mb-0" role="alert">
              {error}
            </div>
          )}

          <div className="pt-3 border-top d-flex align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-1 small text-secondary">
              <Lock size={14} className="text-hg-blue" aria-hidden="true" />
              <span>Protected by HANDY GRID Escrow</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn hg-btn-primary px-4 py-2"
            >
              {submitting ? 'Saving Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      )}
    </ModalBackdrop>
  );
}

export function ProviderApplicationModal({
  currentUser,
  onUserSignedIn,
  onClose,
}) {
  const { signInOrRegister } = useMarketplace();
  const [name, setName] = useState(currentUser?.displayName || '');
  const [category, setCategory] = useState('Plumbing');
  const [locality, setLocality] = useState('Anaji, Takoradi');
  const [experience, setExperience] = useState('3 to 5 years');
  const [phone, setPhone] = useState('');
  const [hasGhanaCard, setHasGhanaCard] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter your full name or business name.');
      return;
    }
    if (phone.trim().length < 9) {
      setError('Please enter an active Ghanaian phone number.');
      return;
    }
    if (!hasGhanaCard) {
      setError('Ghana Card verification is required for all HANDY GRID professionals.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      let activeUser = currentUser;
      if (!activeUser) {
        activeUser = signInOrRegister({
          fullName: name.trim(),
          email: `${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '.')}@handygrid.gh`,
          role: 'provider',
          locality,
        });
        onUserSignedIn(activeUser);
      }

      const appId = await submitProviderApplication(activeUser, {
        fullName: name.trim(),
        category,
        locality,
        experience,
        phone: phone.trim(),
        hasGhanaCard,
      });
      setSubmittedId(appId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalBackdrop title="Join HANDY GRID as a Service Provider" onClose={onClose}>
      {submittedId ? (
        <div className="text-center py-3">
          <div className="hg-icon-box mx-auto mb-3 hg-icon-lg">
            <CheckCircle2 size={28} aria-hidden="true" />
          </div>
          <h3 className="font-display h4 fw-bold text-hg-navy mb-2">
            Application Saved
          </h3>
          <p className="small text-secondary mx-auto hg-max-w-sm mb-4">
            Thank you, <span className="fw-semibold text-hg-navy">{name}</span>. Our Takoradi vetting team will contact you at <span className="fw-medium tabular-nums">{phone}</span> within 24 hours to verify your {category} profile.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn hg-btn-primary px-4 py-2"
          >
            Back to HANDY GRID
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="prov-name" className="form-label small fw-medium">
              Full Name or Business Name
            </label>
            <input
              id="prov-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
             
              className="form-control"
            />
          </div>

          <div className="row g-3">
            <div className="col-sm-6">
              <label htmlFor="prov-cat" className="form-label small fw-medium">
                Primary Trade / Service
              </label>
              <select
                id="prov-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="form-select"
              >
                {SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6">
              <label htmlFor="prov-loc" className="form-label small fw-medium">
                Primary Locality
              </label>
              <select
                id="prov-loc"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="form-select"
              >
                {GHANA_LOCALITIES.filter((l) => l !== DEFAULT_LOCALITY).map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-sm-6">
              <label htmlFor="prov-exp" className="form-label small fw-medium">
                Years of Experience
              </label>
              <select
                id="prov-exp"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="form-select"
              >
                <option>1 to 2 years</option>
                <option>3 to 5 years</option>
                <option>6 to 10 years</option>
                <option>10+ years</option>
              </select>
            </div>

            <div className="col-sm-6">
              <label htmlFor="prov-phone" className="form-label small fw-medium">
                Active MoMo / Phone Number
              </label>
              <input
                id="prov-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="024 881 2045"
                className="form-control"
              />
            </div>
          </div>

          <div className="form-check">
            <input
              id="prov-ghana-card"
              type="checkbox"
              checked={hasGhanaCard}
              onChange={(e) => setHasGhanaCard(e.target.checked)}
              className="form-check-input"
            />
            <label htmlFor="prov-ghana-card" className="form-check-label small text-secondary">
              I hold a valid Ghana Card and agree to HANDY GRID’s trade verification and workmanship standards.
            </label>
          </div>

          {error && (
            <div className="alert alert-danger py-2 small mb-0" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn hg-btn-primary w-100 py-2"
          >
            {submitting ? 'Submitting Application...' : 'Submit Provider Application'}
          </button>
        </form>
      )}
    </ModalBackdrop>
  );
}
