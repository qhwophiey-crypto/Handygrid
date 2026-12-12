/**
 * Owner: Member 2 (Design System) & Member 4
 * Purpose: Dashboard layout shell for the Service Provider portal.
 */

import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';

export default function ProviderLayout() {
  const navItems = [
    { name: 'Dashboard', path: '/provider/dashboard' },
    { name: 'Availability', path: '/provider/availability' },
    { name: 'Bookings', path: '/provider/bookings' },
    { name: 'Manage Services', path: '/provider/services' },
    { name: 'Verification', path: '/provider/verification' },
    { name: 'Wallet', path: '/provider/wallet' },
  ];

  return (
    <div className="d-flex min-vh-100 bg-light">
      <aside
        className="bg-white border-end p-3"
        style={{ width: '250px', flexShrink: 0 }}
      >
        <h4 className="fw-bold text-primary mb-4">
          HANDY GRID
        </h4>

        <p className="text-muted small fw-semibold">
          PROVIDER PORTAL
        </p>

        <nav className="nav flex-column gap-2">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `nav-link rounded ${
                  isActive
                    ? 'bg-primary text-white'
                    : 'text-dark'
                }`
              }
            >
              {item.name}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="flex-grow-1 p-4">
        <Outlet />
      </main>
    </div>
  );
}

