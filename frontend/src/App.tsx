import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { RealtimeProvider } from './context/RealtimeProvider';
import Sidebar from './components/sidebar';
import Navbar from './components/navbar';
import Dashboard from './pages/dashboard';
import PortalSectionPage from './pages/PortalSectionPage';

function App() {
  return (
    <BrowserRouter>
      <RealtimeProvider>
        <div className="app-layout">
          <Sidebar />

          <main className="main-area">
            <Navbar />

            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route
                path="/services"
                element={
                  <PortalSectionPage
                    title="Find Services"
                    description="Browse and request available services."
                    icon="bi-search"
                  />
                }
              />
              <Route
                path="/bookings"
                element={
                  <PortalSectionPage
                    title="My Bookings"
                    description="Track your scheduled, pending, and completed bookings."
                    icon="bi-calendar-check"
                  />
                }
              />
              <Route
                path="/messages"
                element={
                  <PortalSectionPage
                    title="Messages"
                    description="Real-time messages with your service providers."
                    icon="bi-chat-dots"
                  />
                }
              />
              <Route
                path="/payments"
                element={
                  <PortalSectionPage
                    title="Payments"
                    description="View invoices, receipts, and payment methods."
                    icon="bi-credit-card"
                  />
                }
              />
              <Route
                path="/profile"
                element={
                  <PortalSectionPage
                    title="My Profile"
                    description="Manage your contact details and preferences."
                    icon="bi-person"
                  />
                }
              />
              <Route
                path="/settings"
                element={
                  <PortalSectionPage
                    title="Settings"
                    description="Configure notifications and account preferences."
                    icon="bi-gear"
                  />
                }
              />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
        </div>
      </RealtimeProvider>
    </BrowserRouter>
  );
}

export default App;
