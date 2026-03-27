import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';

const navItems = [
  { path: '/', label: 'Dashboard', icon: '📊' },
  { path: '/turfs', label: 'Turfs', icon: '🏟️' },
  { path: '/bookings', label: 'Bookings', icon: '📋' },
  { path: '/users', label: 'Users', icon: '👥' },
  { path: '/reviews', label: 'Reviews', icon: '⭐' },
];

function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="admin-layout">
      {/* Backdrop for mobile */}
      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />}

      <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''} ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <span className="logo-icon">⚡</span>
            {!collapsed && <span className="logo-text">TurfBook</span>}
          </div>
          <button className="btn-icon sidebar-toggle" onClick={() => setCollapsed(!collapsed)} title="Toggle sidebar">
            {collapsed ? '→' : '←'}
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`}
              onClick={() => setMobileOpen(false)}
              title={item.label}
            >
              <span className="sidebar-icon">{item.icon}</span>
              {!collapsed && <span className="sidebar-label">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{user?.name?.[0] || 'A'}</div>
            {!collapsed && (
              <div className="sidebar-user-info">
                <span className="sidebar-user-name">{user?.name}</span>
                <span className="sidebar-user-role">Administrator</span>
              </div>
            )}
          </div>
          <button className="btn-icon" onClick={handleLogout} title="Logout" style={{ color: 'var(--color-danger)' }}>
            ⏻
          </button>
        </div>
      </aside>

      <main className="admin-main">
        {/* Mobile menu button */}
        <button className="mobile-menu-btn btn-icon" onClick={() => setMobileOpen(true)}>☰</button>
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
