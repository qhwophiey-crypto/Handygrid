/**
 * Owner: Member 3 & Member 4 & Member 5
 * Purpose: Member & Operations Dashboard (/dashboard) matching the preferred handy-grid
 * DashboardPage layout and style.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import usePageMeta from '../../hooks/usePageMeta.js';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Shield,
  XCircle,
} from '../../components/common/LucideIcons.jsx';
import {
  isAdminUser,
  subscribeBookings,
  subscribeProviderApplications,
  updateApplicationStatus,
  updateBookingStatus,
} from '../../services/demoCatalogService.js';
import { useMarketplace } from '../../context/AuthContext.jsx';

const STATUS_LABELS = {
  pending: { label: 'Pending Confirmation', style: 'text-bg-warning bg-opacity-25 text-dark border border-warning-subtle' },
  confirmed: { label: 'Confirmed', style: 'text-bg-primary bg-opacity-10 text-hg-blue border border-primary-subtle' },
  completed: { label: 'Completed', style: 'text-bg-success bg-opacity-10 text-success border border-success-subtle' },
  cancelled: { label: 'Cancelled', style: 'text-bg-secondary bg-opacity-10 text-secondary border' },
  submitted: { label: 'Submitted', style: 'text-bg-primary bg-opacity-10 text-hg-blue border border-primary-subtle' },
  under_review: { label: 'Under Review', style: 'text-bg-warning bg-opacity-25 text-dark border border-warning-subtle' },
  approved: { label: 'Approved', style: 'text-bg-success bg-opacity-10 text-success border border-success-subtle' },
  declined: { label: 'Declined', style: 'text-bg-danger bg-opacity-10 text-danger border border-danger-subtle' },
};

export default function CustomerBookingsPage() {
  usePageMeta({
    title: 'Member Dashboard — HANDY GRID',
    description: 'Manage your Takoradi service bookings and provider applications.',
  });

  const navigate = useNavigate();
  const { currentUser, setAuthModalMode } = useMarketplace();
  const [activeTab, setActiveTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [applications, setApplications] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const admin = isAdminUser(currentUser);

  useEffect(() => {
    if (!currentUser) return undefined;
    const unsubBookings = subscribeBookings(
      currentUser,
      (rows) => setBookings(rows),
      (err) => setError(err.message)
    );
    const unsubApps = subscribeProviderApplications(
      currentUser,
      (rows) => setApplications(rows),
      (err) => setError(err.message)
    );
    return () => {
      unsubBookings();
      unsubApps();
    };
  }, [currentUser]);

  if (!currentUser) {
    return (
      <section className="section-blue-tint py-5 text-center px-3 hg-min-h-70 d-flex align-items-center">
        <div className="mx-auto bg-white border border-hg-blue rounded-4 p-5 shadow-sm hg-max-w-sm">
          <h1 className="font-display h5 fw-bold text-hg-navy">
            Sign In to View Your Dashboard
          </h1>
          <p className="mt-2 small text-secondary mb-4">
            Sign in to track your Takoradi service bookings and provider applications.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalMode('login')}
            className="btn hg-btn-primary px-4 py-2"
          >
            Sign In to HANDY GRID
          </button>
        </div>
      </section>
    );
  }

  const handleBookingAction = async (bookingId, nextStatus) => {
    setBusyId(bookingId);
    setError('');
    try {
      await updateBookingStatus(bookingId, nextStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update booking.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAppAction = async (appId, nextStatus) => {
    setBusyId(appId);
    setError('');
    try {
      await updateApplicationStatus(appId, nextStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update application.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white hg-min-h-70">
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4 d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3">
          <div>
            <p className="small fw-semibold text-hg-blue-light mb-1">
              {admin ? 'Takoradi Operations Console' : 'Member Dashboard'}
            </p>
            <h1 className="font-display h2 fw-bold text-white mb-0">
              Welcome, {currentUser.displayName || currentUser.email}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate('/services')}
            className="btn btn-light text-hg-navy fw-semibold px-4 py-2 rounded-3 text-nowrap"
          >
            Book a New Service
          </button>
        </div>
      </section>

      <section className="section-blue-tint py-5">
        <div className="container-lg px-3 px-lg-4">
          <div className="nav nav-pills bg-white border border-hg-blue rounded-3 p-1 mb-4 hg-max-w-sm">
            <button
              type="button"
              onClick={() => setActiveTab('bookings')}
              className={`nav-link flex-fill small fw-semibold tabular-nums ${
                activeTab === 'bookings' ? 'active hg-btn-primary' : 'text-body'
              }`}
            >
              Service Bookings ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('applications')}
              className={`nav-link flex-fill small fw-semibold tabular-nums ${
                activeTab === 'applications' ? 'active hg-btn-primary' : 'text-body'
              }`}
            >
              Applications ({applications.length})
            </button>
          </div>

          {error && (
            <div className="alert alert-danger small" role="alert">
              {error}
            </div>
          )}

          {activeTab === 'bookings' ? (
            bookings.length === 0 ? (
              <div className="py-5 px-4 text-center border border-hg-blue rounded-4 bg-white shadow-sm">
                <Calendar size={32} className="text-hg-blue mx-auto mb-2" aria-hidden="true" />
                <p className="font-display h6 fw-semibold text-hg-navy mb-1">
                  No bookings recorded yet
                </p>
                <p className="small text-secondary mx-auto hg-max-w-sm mb-4">
                  Browse verified Takoradi specialists to book your first service appointment.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/services')}
                  className="btn hg-btn-primary px-4 py-2"
                >
                  Explore Services
                </button>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {bookings.map((bk) => {
                  const statusMeta = STATUS_LABELS[bk.status] || STATUS_LABELS.pending;
                  return (
                    <div
                      key={bk.id}
                      className="p-4 rounded-4 border border-hg-blue bg-white shadow-sm"
                    >
                      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
                        <div>
                          <p className="small fw-semibold text-hg-blue tabular-nums mb-1">
                            Ref: {bk.bookingRef} · {bk.providerCategory}
                          </p>
                          <h2 className="font-display h5 fw-semibold text-hg-navy mb-1">
                            {bk.serviceName}
                          </h2>
                          <p className="small text-secondary mb-0">
                            Specialist: {bk.providerName} · Customer: {bk.customerName}
                          </p>
                        </div>
                        <span className={`px-2 py-1 rounded-2 small fw-medium ${statusMeta.style}`}>
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="row g-2 small text-body pt-3 border-top border-light-subtle">
                        <div className="col-sm-6 d-flex align-items-center gap-2">
                          <Calendar size={14} className="text-hg-blue flex-shrink-0" aria-hidden="true" />
                          <span>
                            {bk.preferredDate} ({bk.timeSlot})
                          </span>
                        </div>
                        <div className="col-sm-6 d-flex align-items-center gap-2">
                          <MapPin size={14} className="text-hg-blue flex-shrink-0" aria-hidden="true" />
                          <span>{bk.address}</span>
                        </div>
                      </div>

                      <div className="d-flex flex-wrap align-items-center gap-2 pt-3">
                        {bk.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busyId === bk.id}
                            onClick={() => handleBookingAction(bk.id, 'cancelled')}
                            className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                          >
                            <XCircle size={14} aria-hidden="true" />
                            <span>Cancel Booking</span>
                          </button>
                        )}
                        {admin && bk.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busyId === bk.id}
                            onClick={() => handleBookingAction(bk.id, 'confirmed')}
                            className="btn btn-sm hg-btn-primary d-inline-flex align-items-center gap-1"
                          >
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>Confirm Appointment</span>
                          </button>
                        )}
                        {admin && bk.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={busyId === bk.id}
                            onClick={() => handleBookingAction(bk.id, 'completed')}
                            className="btn btn-sm btn-success d-inline-flex align-items-center gap-1"
                          >
                            <Shield size={14} aria-hidden="true" />
                            <span>Mark Completed</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : applications.length === 0 ? (
            <div className="py-5 px-4 text-center border border-hg-blue rounded-4 bg-white shadow-sm">
              <ClipboardList size={32} className="text-hg-blue mx-auto mb-2" aria-hidden="true" />
              <p className="font-display h6 fw-semibold text-hg-navy mb-1">
                No provider applications yet
              </p>
              <p className="small text-secondary mx-auto hg-max-w-sm mb-0">
                Skilled professionals in Takoradi and environs can apply to join HANDY GRID from the For Providers page.
              </p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {applications.map((appItem) => {
                const statusMeta = STATUS_LABELS[appItem.status] || STATUS_LABELS.submitted;
                return (
                  <div
                    key={appItem.id}
                    className="p-4 rounded-4 border border-hg-blue bg-white shadow-sm"
                  >
                    <div className="d-flex flex-wrap align-items-start justify-content-between gap-2">
                      <div>
                        <p className="small fw-semibold text-hg-blue mb-1">
                          {appItem.category} · {appItem.locality}
                        </p>
                        <h2 className="font-display h5 fw-semibold text-hg-navy mb-1">
                          {appItem.fullName}
                        </h2>
                        <p className="small text-secondary tabular-nums mb-0">
                          Experience: {appItem.experience} · Phone: {appItem.phone}
                        </p>
                      </div>
                      <span className={`px-2 py-1 rounded-2 small fw-medium ${statusMeta.style}`}>
                        {statusMeta.label}
                      </span>
                    </div>

                    {admin && appItem.status !== 'approved' && (
                      <div className="d-flex flex-wrap align-items-center gap-2 pt-3 mt-3 border-top border-light-subtle">
                        <button
                          type="button"
                          disabled={busyId === appItem.id}
                          onClick={() => handleAppAction(appItem.id, 'under_review')}
                          className="btn btn-sm hg-btn-outline"
                        >
                          Mark Under Review
                        </button>
                        <button
                          type="button"
                          disabled={busyId === appItem.id}
                          onClick={() => handleAppAction(appItem.id, 'approved')}
                          className="btn btn-sm btn-success"
                        >
                          Approve Provider
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
