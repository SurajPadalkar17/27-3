import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../../context/AuthContext';
import AnimatedGrid from './AnimatedGrid';
import styles from './Auth.module.css';

function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register, googleLogin } = useAuth();
  const navigate = useNavigate();

  const update = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await register(form.name, form.email, form.password, form.phone);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setLoading(true);
    try {
      await googleLogin(credentialResponse.credential);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Google Sign-In failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google Sign-In was cancelled or failed. Please try again.');
  };

  return (
    <div className={styles.page}>
      <AnimatedGrid />
      <div className={styles.card}>
        {/* Logo */}
        <div className={styles.logo}>
          <span className={styles.logoIcon}>⚽</span>
        </div>

        <h1 className={styles.title}>Create account</h1>
        <p className={styles.subtitle}>Join TurfBook and start booking premium turfs</p>

        {error && <div className={styles.error}>⚠️ {error}</div>}

        {/* Google Sign-Up */}
        <div id="google-signup-container" style={{ display: 'flex', justifyContent: 'center' }}>
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={handleGoogleError}
            useOneTap={false}
            theme="filled_black"
            shape="rectangular"
            size="large"
            text="signup_with"
            logo_alignment="left"
            width="400"
          />
        </div>

        <div className={styles.divider}>
          <span>or register with email</span>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="register-name">Full Name</label>
            <input
              type="text"
              id="register-name"
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="John Doe"
              required
              autoComplete="name"
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="register-email">Email address</label>
            <input
              type="email"
              id="register-email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="register-phone">Phone (optional)</label>
            <input
              type="tel"
              id="register-phone"
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="9876543210"
              autoComplete="tel"
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="register-password">Password</label>
            <input
              type="password"
              id="register-password"
              value={form.password}
              onChange={(e) => update('password', e.target.value)}
              placeholder="Minimum 6 characters"
              required
              autoComplete="new-password"
            />
          </div>
          <button type="submit" className={styles.submitBtn} disabled={loading} id="register-submit">
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p className={styles.switch}>
          Already have an account? <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
