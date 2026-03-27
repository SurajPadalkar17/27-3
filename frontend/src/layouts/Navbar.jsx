import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import styles from './Navbar.module.css';

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setMenuOpen(false);
  };

  return (
    <nav className={styles.navbar} id="main-navbar">
      <div className={styles.container}>
        <Link to="/" className={styles.logo}>
          <span className={styles.logoIcon}>⚽</span>
          <span className={styles.logoText}>TurfBook</span>
        </Link>

        <div className={styles.navLinks}>
          <Link to="/search" className={styles.navLink}>Explore</Link>
          {user && <Link to="/dashboard" className={styles.navLink}>My Bookings</Link>}
          {user?.role === 'admin' && <Link to="/admin" className={styles.navLink}>Admin</Link>}
        </div>

        <div className={styles.navRight}>
          {user ? (
            <div className={styles.userMenu}>
              <button className={styles.avatarBtn} onClick={() => setMenuOpen(!menuOpen)} id="user-menu-btn">
                <span className={styles.avatarCircle}>{user.name?.charAt(0).toUpperCase()}</span>
                <span className={styles.userName}>{user.name}</span>
              </button>
              {menuOpen && (
                <div className={styles.dropdown}>
                  <Link to="/profile" className={styles.dropItem} onClick={() => setMenuOpen(false)}>Profile</Link>
                  <Link to="/dashboard" className={styles.dropItem} onClick={() => setMenuOpen(false)}>My Bookings</Link>
                  <button className={styles.dropItem} onClick={handleLogout}>Logout</button>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.authBtns}>
              <Link to="/login" className={styles.loginBtn}>Sign In</Link>
              <Link to="/register" className={styles.registerBtn}>Sign Up</Link>
            </div>
          )}

          <button className={styles.hamburger} onClick={() => setMenuOpen(!menuOpen)} id="mobile-menu-btn">
            <span></span><span></span><span></span>
          </button>
        </div>

        {menuOpen && (
          <div className={styles.mobileMenu}>
            <Link to="/search" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Explore</Link>
            {user && <Link to="/dashboard" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>My Bookings</Link>}
            {user?.role === 'admin' && <Link to="/admin" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Admin</Link>}
            {!user && <>
              <Link to="/login" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Sign In</Link>
              <Link to="/register" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Sign Up</Link>
            </>}
            {user && <button className={styles.mobileLink} onClick={handleLogout}>Logout</button>}
          </div>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
