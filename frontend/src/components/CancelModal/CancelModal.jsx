import { useEffect } from 'react';
import styles from './CancelModal.module.css';

const POLICY_TIERS = [
  { threshold: '> 48 hours', refund: '100%', color: '#10b981', label: 'Full Refund' },
  { threshold: '24 – 48 hours', refund: '75%',  color: '#f59e0b', label: 'Partial Refund' },
  { threshold: '12 – 24 hours', refund: '50%',  color: '#f59e0b', label: 'Partial Refund' },
  { threshold: '< 12 hours',   refund: '0%',   color: '#ef4444', label: 'No Refund' },
];

function calculateRefundPercentage(bookingDate, slotStart) {
  const now = new Date();
  const [hours, minutes] = (slotStart || '00:00').split(':').map(Number);
  const bookingDateTime = new Date(bookingDate);
  bookingDateTime.setHours(hours, minutes || 0, 0, 0);
  const hoursUntil = (bookingDateTime - now) / (1000 * 60 * 60);

  if (hoursUntil > 48) return { pct: 100, tier: 'Full Refund', color: '#10b981', hours: Math.round(hoursUntil) };
  if (hoursUntil > 24) return { pct: 75,  tier: '75% Refund',  color: '#f59e0b', hours: Math.round(hoursUntil) };
  if (hoursUntil > 12) return { pct: 50,  tier: '50% Refund',  color: '#f59e0b', hours: Math.round(hoursUntil) };
  return { pct: 0, tier: 'No Refund', color: '#ef4444', hours: Math.max(0, Math.round(hoursUntil)) };
}

function CancelModal({ booking, onConfirm, onClose, loading }) {
  // Lock body scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  if (!booking) return null;

  const earliestSlot = booking.timeSlots?.[0]?.start || '00:00';
  const refund = calculateRefundPercentage(booking.date, earliestSlot);
  const refundAmount = Math.round((booking.totalAmount * refund.pct) / 100);
  const bookingDate = new Date(booking.date).toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="cancel-title">
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHeader}>
          <div className={styles.warningIcon}>⚠️</div>
          <div>
            <h2 id="cancel-title" className={styles.modalTitle}>Cancel Booking?</h2>
            <p className={styles.modalSubtitle}>{booking.turf?.name || 'Your booking'}</p>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* Booking summary */}
        <div className={styles.bookingSummary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>📅 Date</span>
            <span className={styles.summaryValue}>{bookingDate}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>🕐 Slots</span>
            <span className={styles.summaryValue}>
              {booking.timeSlots?.map((s) => `${s.start}–${s.end}`).join(', ')}
            </span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>💰 Amount Paid</span>
            <span className={styles.summaryValue}>₹{booking.totalAmount?.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Refund result */}
        <div className={styles.refundCard} style={{ borderColor: `${refund.color}30` }}>
          <div className={styles.refundHeader}>
            <span className={styles.refundLabel}>Your Refund</span>
            <span className={styles.refundBadge} style={{ background: `${refund.color}18`, color: refund.color }}>
              {refund.tier}
            </span>
          </div>
          <div className={styles.refundAmount} style={{ color: refund.color }}>
            ₹{refundAmount.toLocaleString('en-IN')}
            <span className={styles.refundPct}> ({refund.pct}%)</span>
          </div>
          <p className={styles.refundNote}>
            {refund.hours > 0
              ? `Booking is ${refund.hours}h away. `
              : 'Booking time has passed. '}
            Refund will be processed by the turf owner within 3–5 business days.
          </p>
        </div>

        {/* Policy table */}
        <div className={styles.policySection}>
          <p className={styles.policyTitle}>📜 TurfBook Cancellation Policy</p>
          <div className={styles.policyTable}>
            {POLICY_TIERS.map((tier, i) => {
              const isActive =
                (tier.refund === '100%' && refund.pct === 100) ||
                (tier.refund === '75%'  && refund.pct === 75)  ||
                (tier.refund === '50%'  && refund.pct === 50)  ||
                (tier.refund === '0%'   && refund.pct === 0);
              return (
                <div key={i} className={`${styles.policyRow} ${isActive ? styles.activeRow : ''}`}>
                  <span className={styles.policyThreshold}>{tier.threshold}</span>
                  <span className={styles.policyRefund} style={{ color: isActive ? tier.color : 'inherit' }}>
                    {tier.refund} {tier.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className={styles.actions}>
          <button className={styles.keepBtn} onClick={onClose} disabled={loading}>
            Keep Booking
          </button>
          <button
            className={styles.confirmCancelBtn}
            onClick={onConfirm}
            disabled={loading}
            id="confirm-cancel-btn"
          >
            {loading ? (
              <span className={styles.spinner} />
            ) : (
              <>Cancel & Get ₹{refundAmount.toLocaleString('en-IN')} Back</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CancelModal;
