import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getMyBookings, cancelBooking } from '../../services/bookingService';
import { formatPrice, formatDate, formatTime } from '../../utils/formatters';
import CancelModal from '../../components/CancelModal/CancelModal';
import styles from './Dashboard.module.css';

function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    loadBookings();
  }, [user, filter]);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter) params.status = filter;
      const { data } = await getMyBookings(params);
      setBookings(data.bookings || []);
    } catch (err) {
      console.error('Failed to load bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelClick = (booking) => setCancelTarget(booking);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelBooking(cancelTarget._id);
      setCancelTarget(null);
      loadBookings();
    } catch (err) {
      alert(err.response?.data?.message || 'Cancellation failed');
    } finally {
      setCancelling(false);
    }
  };

  const getStatusClass = (status) => {
    const map = {
      confirmed: styles.confirmed,
      pending: styles.pending,
      cancelled: styles.cancelled,
      completed: styles.completed,
    };
    return map[status] || '';
  };

  if (!user) return null;

  const FILTERS = ['', 'confirmed', 'pending', 'cancelled', 'completed'];

  return (
    <div className={`container ${styles.page}`}>
      {/* Cancel Modal */}
      {cancelTarget && (
        <CancelModal
          booking={cancelTarget}
          onConfirm={handleConfirmCancel}
          onClose={() => setCancelTarget(null)}
          loading={cancelling}
        />
      )}

      {/* Header */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>My Bookings</h1>
          <p className={styles.pageSubtitle}>View and manage all your turf reservations</p>
        </div>
        <Link to="/search" className={styles.newBooking} id="book-new-turf-btn">
          + Book a Turf
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className={styles.filters}>
        {FILTERS.map((s) => (
          <button
            key={s || 'all'}
            className={`${styles.filterBtn} ${filter === s ? styles.activeFilter : ''}`}
            onClick={() => setFilter(s)}
          >
            {s || 'All'}
          </button>
        ))}
      </div>

      {/* Bookings */}
      {loading ? (
        <div className={styles.list}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 140, borderRadius: '1rem' }} />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>📅</div>
          <h3>No bookings found</h3>
          <p>
            {filter
              ? `No ${filter} bookings yet.`
              : 'You haven\'t made any bookings yet.'}
          </p>
          <Link to="/search" className={styles.newBooking} style={{ marginTop: 20 }}>
            Explore Turfs
          </Link>
        </div>
      ) : (
        <div className={styles.list}>
          {bookings.map((b) => (
            <div key={b._id} className={styles.bookingCard}>
              {/* Turf image strip */}
              {b.turf?.images?.[0] && (
                <div
                  className={styles.cardImage}
                  style={{ backgroundImage: `url(${b.turf.images[0]})` }}
                />
              )}
              <div className={styles.bookingMain}>
                <div className={styles.bookingInfo}>
                  <h3 className={styles.turfName}>{b.turf?.name || 'Unknown Turf'}</h3>
                  <p className={styles.bookingMeta}>
                    <span>📍 {b.turf?.address?.city}</span>
                    <span>📅 {formatDate(b.date)}</span>
                  </p>
                  <div className={styles.slotChips}>
                    {b.timeSlots?.map((s, i) => (
                      <span key={i} className={styles.slotChip}>
                        🕐 {formatTime(s.start)} – {formatTime(s.end)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className={styles.bookingRight}>
                  <span className={`${styles.status} ${getStatusClass(b.status)}`}>
                    {b.status}
                  </span>
                  <p className={styles.bookingAmount}>{formatPrice(b.totalAmount)}</p>
                  {(b.status === 'pending' || b.status === 'confirmed') && (
                    <button
                      className={styles.cancelBtn}
                      onClick={() => handleCancelClick(b)}
                      id={`cancel-booking-${b._id}`}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default UserDashboard;
