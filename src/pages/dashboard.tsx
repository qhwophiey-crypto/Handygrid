import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardCard from '../components/dashboardcard';
import { useStompSubscription } from '../hooks/useRealtime';
import {
  fetchBookings,
  fetchDashboardSummary,
  fetchRecentActivity,
} from '../services/dashboardService';
import type {
  ActivityItem,
  BookingItem,
  DashboardSummary,
} from '../types/portal';

const Dashboard = () => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    const [summaryRes, bookingsRes, activityRes] = await Promise.allSettled([
      fetchDashboardSummary(signal),
      fetchBookings(signal),
      fetchRecentActivity(signal),
    ]);

    if (signal?.aborted) {
      return;
    }

    if (summaryRes.status === 'fulfilled') {
      setSummary(summaryRes.value);
    }
    if (bookingsRes.status === 'fulfilled') {
      setBookings(bookingsRes.value);
    }
    if (activityRes.status === 'fulfilled') {
      setActivities(activityRes.value);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadDashboardData(controller.signal);
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadDashboardData]);

  useStompSubscription('/topic/dashboard', (message) => {
    try {
      const updated = JSON.parse(message.body) as DashboardSummary;
      setSummary(updated);
    } catch {
      void loadDashboardData();
    }
  });

  useStompSubscription('/topic/bookings', () => {
    void loadDashboardData();
  });

  const stats = [
    {
      title: 'Total Bookings',
      icon: 'bi-calendar-check',
      color: 'blue',
      value: summary?.totalBookings,
    },
    {
      title: 'Upcoming Bookings',
      icon: 'bi-calendar-event',
      color: 'orange',
      value: summary?.upcomingBookings,
    },
    {
      title: 'Completed Bookings',
      icon: 'bi-check-circle',
      color: 'green',
      value: summary?.completedBookings,
    },
    {
      title: 'Pending Bookings',
      icon: 'bi-hourglass-split',
      color: 'purple',
      value: summary?.pendingBookings,
    },
  ];

  return (
    <div className="dashboard-content">
      {/* Welcome Section */}
      <div className="welcome-section">
        <div>
          <h2>Welcome back! 👋</h2>
          <p>Manage your services, bookings and activities from here.</p>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => navigate('/services')}
        >
          <i className="bi bi-plus-lg me-2"></i>
          Book a Service
        </button>
      </div>

      {/* Booking Summary Cards */}
      <div className="row g-4 mb-4">
        {stats.map((stat) => (
          <div className="col-12 col-sm-6 col-xl-3" key={stat.title}>
            <DashboardCard
              {...stat}
              subtitle={loading ? 'Loading...' : undefined}
            />
          </div>
        ))}
      </div>

      {/* Main Dashboard Sections */}
      <div className="row g-4">
        {/* Upcoming Bookings */}
        <div className="col-lg-8">
          <div className="content-card">
            <div className="section-heading">
              <h5>Upcoming Bookings</h5>
            </div>

            {bookings.length > 0 ? (
              <div className="portal-list">
                {bookings.slice(0, 5).map((booking) => (
                  <div className="portal-list-item" key={booking.id}>
                    <div>
                      <strong>{booking.serviceName}</strong>
                      <small className="d-block">
                        {booking.providerName ?? 'Assigned Provider'} ·{' '}
                        {booking.scheduledAt}
                      </small>
                    </div>
                    <span className="status-pill">{booking.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <i className="bi bi-calendar2-x"></i>
                <h6>No booking information available</h6>
                <p>Your upcoming bookings will appear here.</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="col-lg-4">
          <div className="content-card">
            <div className="section-heading">
              <h5>Quick Actions</h5>
            </div>

            <div className="quick-actions">
              <button onClick={() => navigate('/services')}>
                <i className="bi bi-search"></i>
                Find a Service
              </button>

              <button onClick={() => navigate('/bookings')}>
                <i className="bi bi-calendar-plus"></i>
                Book a Service
              </button>

              <button onClick={() => navigate('/messages')}>
                <i className="bi bi-chat-dots"></i>
                View Messages
              </button>
            </div>
          </div>
        </div>

        {/* Booking Status Overview */}
        <div className="col-lg-6">
          <div className="content-card">
            <div className="section-heading">
              <h5>Booking Status Overview</h5>
            </div>

            {summary ? (
              <div className="portal-list">
                <div className="portal-list-item">
                  <span>Upcoming</span>
                  <span className="status-pill">{summary.upcomingBookings}</span>
                </div>
                <div className="portal-list-item">
                  <span>Pending</span>
                  <span className="status-pill">{summary.pendingBookings}</span>
                </div>
                <div className="portal-list-item">
                  <span>Completed</span>
                  <span className="status-pill">
                    {summary.completedBookings}
                  </span>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <i className="bi bi-clipboard-data"></i>
                <h6>No booking status available</h6>
                <p>Your booking status information will appear here.</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="col-lg-6">
          <div className="content-card">
            <div className="section-heading">
              <h5>Recent Activity</h5>
            </div>

            {activities.length > 0 ? (
              <div className="portal-list">
                {activities.slice(0, 5).map((item) => (
                  <div className="portal-list-item" key={item.id}>
                    <div>
                      <strong>{item.title}</strong>
                      {item.description && (
                        <small className="d-block">{item.description}</small>
                      )}
                    </div>
                    <small>{item.timestamp}</small>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <i className="bi bi-activity"></i>
                <h6>No recent activity</h6>
                <p>Your recent activities will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
