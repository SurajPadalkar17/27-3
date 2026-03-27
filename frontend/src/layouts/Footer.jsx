import { Link } from 'react-router-dom';
import styles from './Footer.module.css';

function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.grid}>
          {/* Brand */}
          <div className={styles.brand}>
            <span className={styles.logo}>⚽ TurfBook</span>
            <p className={styles.tagline}>
              Find and book the best sports turfs near you. Cricket, football, badminton, tennis & more — all in one place.
            </p>
            <div className={styles.socialRow}>
              <a href="#" className={styles.socialBtn} aria-label="Twitter">𝕏</a>
              <a href="#" className={styles.socialBtn} aria-label="Instagram">📸</a>
              <a href="#" className={styles.socialBtn} aria-label="WhatsApp">💬</a>
            </div>
          </div>

          {/* Quick Links */}
          <div className={styles.links}>
            <h4>Quick Links</h4>
            <Link to="/search">Explore Turfs</Link>
            <Link to="/login">Sign In</Link>
            <Link to="/register">Create Account</Link>
            <Link to="/dashboard">My Bookings</Link>
          </div>

          {/* Sports */}
          <div className={styles.links}>
            <h4>Sports</h4>
            <Link to="/search?sport=cricket">Cricket</Link>
            <Link to="/search?sport=football">Football</Link>
            <Link to="/search?sport=badminton">Badminton</Link>
            <Link to="/search?sport=tennis">Tennis</Link>
            <Link to="/search?sport=basketball">Basketball</Link>
          </div>

          {/* Support */}
          <div className={styles.links}>
            <h4>Support</h4>
            <a href="#">Help Center</a>
            <a href="#">Terms of Service</a>
            <a href="#">Privacy Policy</a>
            <a href="#">Contact Us</a>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className={styles.bottom}>
          <p>© {year} TurfBook. All rights reserved.</p>
          <div className={styles.bottomRight}>
            <a href="#">Privacy</a>
            <a href="#">Terms</a>
            <a href="#">Cookies</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
