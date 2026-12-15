import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import type { CustomerProfile, NotificationItem } from '../types/dashboard';
import { useTheme } from '../hooks/useTheme';
import {
  BellIcon,
  CalendarIcon,
  CardIcon,
  FileTextIcon,
  GridIcon,
  MenuIcon,
  MessageIcon,
  PlusIcon,
  SettingsIcon,
} from './Icons';

interface LayoutShellProps {
  profile: CustomerProfile;
  activeBookingsCount: number;
  pendingQuotesCount: number;
  unreadMessagesCount: number;
  notifications: NotificationItem[];
  wsConnected: boolean;
  onMarkAllRead: () => void;
  onOpenNewBooking: () => void;
  onSignOut?: () => void;
  children: React.ReactNode;
}

const routeTitles: Record<string, string> = {
  '/customers': 'Customer Overview',
  '/customers/bookings': 'My Service Bookings',
  '/customers/quotes': 'Provider Quotes',
  '/customers/messages': 'Live Messages',
  '/customers/payments': 'Invoices & Payments',
  '/customers/settings': 'Account & Addresses',
};

export const LayoutShell: React.FC<LayoutShellProps> = ({
  profile,
  activeBookingsCount,
  pendingQuotesCount,
  unreadMessagesCount,
  notifications,
  wsConnected,
  onMarkAllRead,
  onOpenNewBooking,
  onSignOut,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  const pageTitle = routeTitles[location.pathname] || 'Customer Dashboard';
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const displayName = profile.name.trim() || 'Customer Account';
  const firstName = profile.name.trim().split(' ')[0];

  const initials = profile.name.trim()
    ? profile.name
        .trim()
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'HG';

  return (
    <div className="hg-shell">
      {sidebarOpen && (
        <div
          className="hg-sidebar-overlay d-lg-none"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`hg-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="hg-brand d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <span className="hg-brand-mark">HG</span>
            <div>
              <div className="fw-bold fs-5 lh-1 text-white">HandyGrid</div>
              <small className="text-white-muted">Customer Portal</small>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-hg-white d-lg-none"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>

        <nav className="p-3 d-flex flex-column gap-2 flex-grow-1">
          <NavLink
            to="/customers"
            end
            className={({ isActive }) => `hg-nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="d-flex align-items-center gap-2">
              <GridIcon size={18} />
              Overview
            </span>
          </NavLink>

          <NavLink
            to="/customers/bookings"
            className={({ isActive }) => `hg-nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="d-flex align-items-center gap-2">
              <CalendarIcon size={18} />
              Bookings
            </span>
            {activeBookingsCount > 0 && (
              <span className="hg-nav-badge">{activeBookingsCount}</span>
            )}
          </NavLink>

          <NavLink
            to="/customers/quotes"
            className={({ isActive }) => `hg-nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="d-flex align-items-center gap-2">
              <FileTextIcon size={18} />
              Quotes
            </span>
            {pendingQuotesCount > 0 && (
              <span className="hg-nav-badge">{pendingQuotesCount}</span>
            )}
          </NavLink>

          <NavLink
            to="/customers/messages"
            className={({ isActive }) => `hg-nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="d-flex align-items-center gap-2">
              <MessageIcon size={18} />
              Messages
            </span>
            {unreadMessagesCount > 0 && (
              <span className="hg-nav-badge">{unreadMessagesCount}</span>
            )}
          </NavLink>

          <NavLink
            to="/customers/payments"
            className={({ isActive }) => `hg-nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="d-flex align-items-center gap-2">
              <CardIcon size={18} />
              Payments
            </span>
          </NavLink>

          <NavLink
            to="/customers/settings"
            className={({ isActive }) => `hg-nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="d-flex align-items-center gap-2">
              <SettingsIcon size={18} />
              Settings
            </span>
          </NavLink>
        </nav>

        <div className="p-3 border-top" style={{ borderColor: 'rgba(255,255,255,0.14)' }}>
          <div className="p-3 rounded-3 mb-3" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
            <div className="small fw-semibold text-white">Backend Status</div>
            <div className="small text-white-muted mt-1">
              {wsConnected ? 'Connected (/api/v1 & STOMP)' : 'Not Linked'}
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
              style={{
                width: 38,
                height: 38,
                backgroundColor: '#FFFFFF',
                color: '#0A1B3D',
              }}
            >
              {initials}
            </div>
            <div className="overflow-hidden">
              <div className="fw-semibold text-white text-truncate">{displayName}</div>
              <div className="small text-white-muted text-truncate">
                {profile.tier.trim() || 'Awaiting sign-in'}
              </div>
              {onSignOut && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light mt-1"
                  onClick={onSignOut}
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      <div className="hg-main">
        <header className="hg-topbar d-flex align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="btn btn-hg-outline d-lg-none px-2 py-1"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <MenuIcon />
            </button>
            <div>
              <h1 className="h5 mb-0 fw-bold">{pageTitle}</h1>
              <div className="small text-navy-muted d-none d-sm-block">
                {firstName
                  ? `Welcome back, ${firstName} — manage bookings, quotes, and live technician updates.`
                  : 'Connect your HandyGrid backend API to load customer bookings, quotes, and messages.'}
              </div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 position-relative">
            <button
              type="button"
              className="btn btn-hg-outline d-inline-flex align-items-center gap-1"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
              <span className="d-none d-md-inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              className="btn btn-hg-outline position-relative d-inline-flex align-items-center gap-1"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Toggle notifications"
            >
              <BellIcon size={17} />
              {unreadNotifCount > 0 && (
                <span className="hg-badge-solid py-0 px-2">{unreadNotifCount}</span>
              )}
            </button>

            <button
              type="button"
              className="btn btn-hg-navy d-inline-flex align-items-center gap-2"
              onClick={onOpenNewBooking}
            >
              <PlusIcon size={16} />
              <span className="d-none d-sm-inline">Book Service</span>
            </button>

            {notifOpen && (
              <div
                className="hg-card position-absolute end-0 top-100 mt-2 p-3 shadow-lg"
                style={{ width: 320, zIndex: 1050 }}
              >
                <div className="d-flex align-items-center justify-content-between mb-2 pb-2 border-bottom border-navy-subtle">
                  <span className="fw-bold">Notifications</span>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-hg-outline py-1 px-2"
                      onClick={onMarkAllRead}
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="small text-navy-muted py-2">
                    No notifications yet.
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`p-2 rounded-3 border ${
                          item.read ? 'border-navy-subtle bg-white' : 'border-navy bg-navy-soft'
                        }`}
                      >
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div className="fw-semibold small">{item.title}</div>
                          {!item.read && <span className="hg-badge-solid py-0 px-2">New</span>}
                        </div>
                        <div className="small text-navy-muted mt-1">{item.detail}</div>
                        <div className="small fw-semibold mt-1">{item.time}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="hg-content"><div key={location.pathname} className="hg-route-fade">{children}</div></main>
      </div>
    </div>
  );
};
