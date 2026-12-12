import { NavLink } from 'react-router-dom';

const Sidebar = () => {
  const menuItems = [
    { name: 'Dashboard', icon: 'bi-grid-1x2-fill', path: '/dashboard' },
    { name: 'Find Services', icon: 'bi-search', path: '/services' },
    { name: 'My Bookings', icon: 'bi-calendar-check', path: '/bookings' },
    { name: 'Messages', icon: 'bi-chat-dots', path: '/messages' },
    { name: 'Payments', icon: 'bi-credit-card', path: '/payments' },
    { name: 'My Profile', icon: 'bi-person', path: '/profile' },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h3>Handy<span>Grid</span></h3>
        <small>Customer Portal</small>
      </div>

      <div className="sidebar-menu">
        <p className="menu-label">MAIN MENU</p>

        {menuItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : ''}`
            }
          >
            <i className={`bi ${item.icon}`}></i>
            <span>{item.name}</span>
          </NavLink>
        ))}
      </div>

      <div className="sidebar-bottom">
        <NavLink to="/settings" className="sidebar-link">
          <i className="bi bi-gear"></i>
          <span>Settings</span>
        </NavLink>

        <button className="sidebar-link logout-button">
          <i className="bi bi-box-arrow-right"></i>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;