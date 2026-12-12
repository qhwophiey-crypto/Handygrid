import { useState } from 'react';
import { useRealtime, useStompSubscription } from '../hooks/useRealtime';

const STATUS_LABELS = {
  connected: 'Live',
  connecting: 'Connecting',
  disconnected: 'Offline',
  error: 'Reconnecting',
} as const;

const Navbar = () => {
  const { status, connect } = useRealtime();
  const [unreadCount, setUnreadCount] = useState(0);

  useStompSubscription('/topic/notifications', () => {
    setUnreadCount((count) => count + 1);
  });

  return (
    <nav className="top-navbar">
      <div className="navbar-search">
        <i className="bi bi-search"></i>
        <input type="text" placeholder="Search..." aria-label="Search" />
      </div>

      <div className="navbar-right">
        <button
          type="button"
          className={`connection-badge ${status}`}
          onClick={status !== 'connected' ? connect : undefined}
          title={
            status === 'connected'
              ? 'Real-time STOMP connection active'
              : 'Click to reconnect WebSocket'
          }
        >
          <span className="connection-dot"></span>
          <span>{STATUS_LABELS[status]}</span>
        </button>

        <button
          className="notification-button"
          aria-label="Notifications"
          onClick={() => setUnreadCount(0)}
        >
          <i className="bi bi-bell"></i>
          {unreadCount > 0 && (
            <span className="notification-badge">{unreadCount}</span>
          )}
        </button>

        <div className="navbar-user">
          <div className="user-avatar">
            <i className="bi bi-person"></i>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
