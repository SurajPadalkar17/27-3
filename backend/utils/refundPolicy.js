/**
 * TurfBook Refund Policy
 * ──────────────────────
 * Industry-standard time-based cancellation refund tiers:
 *   > 48 hours before booking  → 100% refund
 *   24–48 hours before booking → 75% refund
 *   12–24 hours before booking → 50% refund
 *   < 12 hours before booking  → 0%  refund (no refund)
 */

/**
 * @param {Date|string} bookingDate  - The date of the booking (YYYY-MM-DD)
 * @param {string}      slotStart   - The earliest slot start time (e.g. "09:00")
 * @param {number}      totalAmount - Total paid amount in INR
 * @returns {{ percentage: number, refundAmount: number, tier: string, hoursUntilBooking: number }}
 */
function calculateRefund(bookingDate, slotStart, totalAmount) {
  const now = new Date();

  // Build the full booking datetime
  const [hours, minutes] = (slotStart || '00:00').split(':').map(Number);
  const bookingDateTime = new Date(bookingDate);
  bookingDateTime.setHours(hours, minutes || 0, 0, 0);

  const hoursUntilBooking = (bookingDateTime - now) / (1000 * 60 * 60);

  let percentage;
  let tier;

  if (hoursUntilBooking > 48) {
    percentage = 100;
    tier = 'Full Refund (cancelled > 48 hours before)';
  } else if (hoursUntilBooking > 24) {
    percentage = 75;
    tier = '75% Refund (cancelled 24–48 hours before)';
  } else if (hoursUntilBooking > 12) {
    percentage = 50;
    tier = '50% Refund (cancelled 12–24 hours before)';
  } else {
    percentage = 0;
    tier = 'No Refund (cancelled < 12 hours before)';
  }

  const refundAmount = Math.round((totalAmount * percentage) / 100);

  return { percentage, refundAmount, tier, hoursUntilBooking: Math.round(hoursUntilBooking) };
}

/**
 * Returns a human-readable HTML block for the cancellation email.
 */
function refundPolicyTable() {
  return `
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
      <thead>
        <tr style="background:#f0fdf4;">
          <th style="padding:10px;border:1px solid #d1fae5;text-align:left;">Time before booking</th>
          <th style="padding:10px;border:1px solid #d1fae5;text-align:left;">Refund</th>
        </tr>
      </thead>
      <tbody>
        <tr><td style="padding:8px 10px;border:1px solid #e5e7eb;">More than 48 hours</td><td style="padding:8px 10px;border:1px solid #e5e7eb;color:#059669;font-weight:600;">100% Full Refund</td></tr>
        <tr><td style="padding:8px 10px;border:1px solid #e5e7eb;">24 – 48 hours</td><td style="padding:8px 10px;border:1px solid #e5e7eb;color:#d97706;font-weight:600;">75% Refund</td></tr>
        <tr><td style="padding:8px 10px;border:1px solid #e5e7eb;">12 – 24 hours</td><td style="padding:8px 10px;border:1px solid #e5e7eb;color:#d97706;font-weight:600;">50% Refund</td></tr>
        <tr><td style="padding:8px 10px;border:1px solid #e5e7eb;">Less than 12 hours</td><td style="padding:8px 10px;border:1px solid #e5e7eb;color:#dc2626;font-weight:600;">No Refund</td></tr>
      </tbody>
    </table>
  `;
}

module.exports = { calculateRefund, refundPolicyTable };
