import React, { useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  HashRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';
import { BookingsPage } from './components/BookingsPage';
import { LayoutShell } from './components/LayoutShell';
import { MessagesPage } from './components/MessagesPage';
import { NewBookingModal } from './components/NewBookingModal';
import { OverviewPage } from './components/OverviewPage';
import { PaymentsPage } from './components/PaymentsPage';
import { QuotesPage } from './components/QuotesPage';
import { SettingsPage } from './components/SettingsPage';
import {
  initialAddresses,
  initialBookings,
  initialMessages,
  initialNotifications,
  initialPayments,
  initialProfile,
  initialQuotes,
  initialThreads,
  serviceCategories,
} from './data/mockData';
import { createCustomerBooking, fetchCustomerDashboard } from './services/api';
import { HandyGridStompService } from './services/wsClient';
import type {
  BookingItem,
  ChatMessage,
  ChatThread,
  CustomerProfile,
  NewBookingPayload,
  NotificationItem,
  PaymentRecord,
  ProviderQuote,
  SavedAddress,
  ServiceCategory,
} from './types/dashboard';

const DashboardRoutes: React.FC = () => {
  const [profile, setProfile] = useState<CustomerProfile>(initialProfile);
  const [addresses, setAddresses] = useState<SavedAddress[]>(initialAddresses);
  const [categories, setCategories] = useState<ServiceCategory[]>(serviceCategories);
  const [bookings, setBookings] = useState<BookingItem[]>(initialBookings);
  const [quotes, setQuotes] = useState<ProviderQuote[]>(initialQuotes);
  const [threads, setThreads] = useState<ChatThread[]>(initialThreads);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [payments, setPayments] = useState<PaymentRecord[]>(initialPayments);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);

  const [wsConnected, setWsConnected] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalCategory, setModalCategory] = useState<string | undefined>(undefined);

  const stompRef = useRef<HandyGridStompService | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCustomerDashboard().then((data) => {
      if (!active || !data) return;
      setProfile(data.profile);
      setAddresses(data.addresses);
      setCategories(data.categories);
      setBookings(data.bookings);
      setQuotes(data.quotes);
      setThreads(data.threads);
      setMessages(data.messages);
      setPayments(data.payments);
      setNotifications(data.notifications);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const service = new HandyGridStompService();
    stompRef.current = service;
    service.connect(
      (connected) => setWsConnected(connected),
      (incoming) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}`,
            threadId: incoming.threadId,
            sender: 'provider',
            senderName: incoming.senderName,
            content: incoming.content,
            timestamp: incoming.timestamp,
          },
        ]);
      }
    );

    return () => {
      service.disconnect();
    };
  }, []);

  const handleOpenBookingModal = (category?: string) => {
    setModalCategory(category);
    setModalOpen(true);
  };

  const handleCreateBooking = async (payload: NewBookingPayload) => {
    const created = await createCustomerBooking(payload);
    setBookings((prev) => [created, ...prev]);
    setNotifications((prev) => [
      {
        id: `not-${Date.now()}`,
        title: `Booking Requested — ${created.id}`,
        detail: `${created.title} submitted for ${created.scheduledDate}.`,
        time: 'Just now',
        read: false,
      },
      ...prev,
    ]);
  };

  const handleCancelBooking = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? { ...item, status: 'Cancelled', progressPercent: 0 }
          : item
      )
    );
  };

  const handleAcceptQuote = (quoteId: string) => {
    const target = quotes.find((q) => q.id === quoteId);
    if (!target || target.status !== 'Pending') return;

    setQuotes((prev) =>
      prev.map((q) => (q.id === quoteId ? { ...q, status: 'Accepted' } : q))
    );

    const newBooking: BookingItem = {
      id: target.id,
      title: target.bookingTitle,
      category: target.category,
      providerName: target.providerName,
      providerCompany: target.providerCompany,
      providerRating: target.providerRating,
      scheduledDate: target.earliestSlot,
      scheduledWindow: '',
      addressLabel: addresses[0]?.label || '',
      status: 'Scheduled',
      progressPercent: 0,
      estimatedCost: target.totalAmount,
      notes: target.scopeSummary,
      timeline: [
        { label: 'Quote Accepted', time: 'Just now', completed: true },
        { label: 'Technician Scheduled', time: target.earliestSlot, completed: true },
      ],
    };

    setBookings((prev) => [newBooking, ...prev]);
  };

  const handleDeclineQuote = (quoteId: string) => {
    setQuotes((prev) =>
      prev.map((q) => (q.id === quoteId ? { ...q, status: 'Declined' } : q))
    );
  };

  const handleSendMessage = (threadId: string, content: string) => {
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      threadId,
      sender: 'customer',
      senderName: profile.name || 'Customer',
      content,
      timestamp: nowLabel,
    };
    setMessages((prev) => [...prev, newMsg]);

    stompRef.current?.sendMessage('/app/chat.send', {
      threadId,
      content,
    });
  };

  const handleSelectThread = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
  };

  const handleAddAddress = (address: Omit<SavedAddress, 'id'>) => {
    setAddresses((prev) => [
      ...prev,
      { ...address, id: `addr-${Date.now()}` },
    ]);
  };

  const activeBookingsCount = bookings.filter(
    (b) =>
      b.status === 'In Progress' ||
      b.status === 'Scheduled' ||
      b.status === 'Requested'
  ).length;
  const pendingQuotesCount = quotes.filter((q) => q.status === 'Pending').length;
  const unreadMessagesCount = threads.reduce((sum, t) => sum + t.unreadCount, 0);

  return (
    <>
      <LayoutShell
        profile={profile}
        activeBookingsCount={activeBookingsCount}
        pendingQuotesCount={pendingQuotesCount}
        unreadMessagesCount={unreadMessagesCount}
        notifications={notifications}
        wsConnected={wsConnected}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onOpenNewBooking={() => handleOpenBookingModal()}
      >
        <Routes>
          <Route
            path="/customers"
            element={
              <OverviewPage
                profile={profile}
                categories={categories}
                bookings={bookings}
                quotes={quotes}
                payments={payments}
                onQuickBookCategory={(cat) => handleOpenBookingModal(cat)}
              />
            }
          />
          <Route
            path="/customers/bookings"
            element={
              <BookingsPage
                bookings={bookings}
                onCancelBooking={handleCancelBooking}
                onOpenNewBooking={() => handleOpenBookingModal()}
              />
            }
          />
          <Route
            path="/customers/quotes"
            element={
              <QuotesPage
                quotes={quotes}
                onAcceptQuote={handleAcceptQuote}
                onDeclineQuote={handleDeclineQuote}
              />
            }
          />
          <Route
            path="/customers/messages"
            element={
              <MessagesPage
                threads={threads}
                messages={messages}
                wsConnected={wsConnected}
                onSendMessage={handleSendMessage}
                onSelectThread={handleSelectThread}
              />
            }
          />
          <Route path="/customers/payments" element={<PaymentsPage payments={payments} />} />
          <Route
            path="/customers/settings"
            element={
              <SettingsPage
                profile={profile}
                addresses={addresses}
                onSaveProfile={setProfile}
                onAddAddress={handleAddAddress}
              />
            }
          />
          <Route path="/customer" element={<Navigate to="/customers" replace />} />
          <Route path="/providers" element={<Navigate to="/customers" replace />} />
          <Route path="/" element={<Navigate to="/customers" replace />} />
          <Route path="*" element={<Navigate to="/customers" replace />} />
        </Routes>
      </LayoutShell>

      <NewBookingModal
        key={modalCategory || 'default'}
        isOpen={modalOpen}
        categories={categories}
        addresses={addresses}
        defaultCategory={modalCategory}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateBooking}
      />
    </>
  );
};

export const App: React.FC = () => {
  const isFileProtocol =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  return isFileProtocol ? (
    <HashRouter>
      <DashboardRoutes />
    </HashRouter>
  ) : (
    <BrowserRouter>
      <DashboardRoutes />
    </BrowserRouter>
  );
};

export default App;
