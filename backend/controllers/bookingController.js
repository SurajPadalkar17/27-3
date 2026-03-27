const supabase = require('../config/supabase');
const { asyncHandler } = require('../utils/helpers');
const sendEmail = require('../utils/sendEmail');
const { calculateRefund, refundPolicyTable } = require('../utils/refundPolicy');

// Helper to format booking like Mongoose document
const formatBooking = (booking) => {
  if (!booking) return null;
  const formatted = {
    ...booking,
    _id: booking.id,
    timeSlots: booking.time_slots,
    playerCount: booking.player_count,
    totalAmount: booking.total_amount,
  };
  
  if (booking.turf) {
    formatted.turf = {
      ...booking.turf,
      _id: booking.turf.id,
      pricePerHour: booking.turf.price_per_hour,
      ownerEmail: booking.turf.owner_email,
      ownerPhone: booking.turf.owner_phone
    };
  }
  
  if (booking.user) {
    formatted.user = {
      ...booking.user,
      _id: booking.user.id
    };
  }

  return formatted;
};

// @desc    Create a booking
// @route   POST /api/bookings
exports.createBooking = asyncHandler(async (req, res) => {
  const { turfId, date, timeSlots, playerCount, notes } = req.body;

  const { data: turf, error: turfError } = await supabase
    .from('turfs')
    .select('*')
    .eq('id', turfId)
    .single();

  if (turfError || !turf) {
    return res.status(404).json({ success: false, message: 'Turf not found' });
  }

  const { data: existingBookings } = await supabase
    .from('bookings')
    .select('time_slots')
    .eq('turf_id', turfId)
    .eq('date', date)
    .in('status', ['confirmed', 'pending']);

  const bookedSlots = new Set();
  if (existingBookings) {
    existingBookings.forEach((b) => b.time_slots.forEach((s) => bookedSlots.add(s.start)));
  }

  const conflictSlot = timeSlots.find((s) => bookedSlots.has(s.start));
  if (conflictSlot) {
    return res.status(400).json({
      success: false,
      message: `Slot ${conflictSlot.start} - ${conflictSlot.end} is already booked`,
    });
  }

  const totalAmount = timeSlots.length * turf.price_per_hour;

  const { data: booking, error: insertError } = await supabase
    .from('bookings')
    .insert({
      user_id: req.user.id,
      turf_id: turfId,
      date,
      time_slots: timeSlots,
      player_count: playerCount,
      total_amount: totalAmount,
      notes,
    })
    .select('*, turf:turfs(id, name, address, images, price_per_hour)')
    .single();

  if (insertError) {
    return res.status(500).json({ success: false, message: 'Booking failed', error: insertError });
  }

  res.status(201).json({ success: true, booking: formatBooking(booking) });
});

// @desc    Get user's bookings
// @route   GET /api/bookings/my
exports.getMyBookings = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 10 } = req.query;
  
  let query = supabase
    .from('bookings')
    .select('*, turf:turfs(id, name, address, images, price_per_hour)', { count: 'exact' })
    .eq('user_id', req.user.id);

  if (status) query = query.eq('status', status);

  const from = (Number(page) - 1) * Number(limit);
  const to = from + Number(limit) - 1;

  query = query.order('created_at', { ascending: false }).range(from, to);

  const { data: bookings, count, error } = await query;

  res.json({ 
    success: true, 
    bookings: bookings ? bookings.map(formatBooking) : [], 
    total: count || 0, 
    totalPages: Math.ceil((count || 0) / Number(limit)) 
  });
});

// @desc    Get single booking
// @route   GET /api/bookings/:id
exports.getBooking = asyncHandler(async (req, res) => {
  const { data: booking, error } = await supabase
    .from('bookings')
    .select('*, turf:turfs(id, name, address, images, price_per_hour, amenities), user:users(id, name, email, phone)')
    .eq('id', req.params.id)
    .single();

  if (error || !booking) {
    return res.status(404).json({ success: false, message: 'Booking not found' });
  }

  if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Not authorized' });
  }

  res.json({ success: true, booking: formatBooking(booking) });
});

// @desc    Cancel booking + send refund email to turf owner
// @route   PUT /api/bookings/:id/cancel
exports.cancelBooking = asyncHandler(async (req, res) => {
  const { data: booking, error: fetchError } = await supabase
    .from('bookings')
    .select('*, turf:turfs(id, name, address, owner_email, owner_phone, price_per_hour), user:users(id, name, email, phone)')
    .eq('id', req.params.id)
    .single();

  if (fetchError || !booking) {
    return res.status(404).json({ success: false, message: 'Booking not found' });
  }

  if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Not authorized' });
  }

  if (booking.status === 'cancelled') {
    return res.status(400).json({ success: false, message: 'Booking already cancelled' });
  }

  const earliestSlot = booking.time_slots.length > 0 ? booking.time_slots[0].start : '00:00';
  const refund = calculateRefund(booking.date, earliestSlot, booking.total_amount);

  const { error: updateError } = await supabase
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', booking.id);

  if (updateError) {
    return res.status(500).json({ success: false, message: 'Failed to update booking status' });
  }

  booking.status = 'cancelled';

  const ownerEmail = booking.turf?.owner_email || process.env.GMAIL_USER;
  const ownerName  = booking.turf?.name ? `${booking.turf.name} Team` : 'Turf Owner';
  const userName   = booking.user?.name || 'A customer';
  const userEmail  = booking.user?.email || 'N/A';
  const userPhone  = booking.user?.phone || 'N/A';

  const bookingDate = new Date(booking.date).toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  const slots = booking.time_slots.map((s) => `${s.start}–${s.end}`).join(', ');

  const refundBadgeColor = refund.percentage === 100 ? '#059669'
    : refund.percentage >= 50 ? '#d97706'
    : '#dc2626';

  const emailHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 20px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
        <tr><td style="background:linear-gradient(135deg,#065f46,#047857);padding:32px 40px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-0.5px;">⚽ TurfBook</h1>
          <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">Booking Cancellation — Action Required</p>
        </td></tr>
        <tr><td style="padding:36px 40px;">
          <h2 style="margin:0 0 8px;font-size:20px;color:#111827;font-weight:700;">Hi ${ownerName},</h2>
          <p style="margin:0 0 24px;color:#6b7280;font-size:15px;line-height:1.6;">A customer has cancelled their booking at your turf. Please review the refund details below.</p>
          <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:24px;margin-bottom:24px;">
            <h3 style="margin:0 0 16px;font-size:16px;color:#111827;font-weight:600;">📋 Booking Details</h3>
            <table style="width:100%;border-collapse:collapse;font-size:14px;color:#374151;">
              <tr><td style="padding:6px 0;width:140px;">Name</td><td style="padding:6px 0;font-weight:600;">${userName}</td></tr>
              <tr><td style="padding:6px 0;">Date</td><td style="padding:6px 0;font-weight:600;">${bookingDate}</td></tr>
              <tr><td style="padding:6px 0;">Amount Paid</td><td style="padding:6px 0;font-weight:600;">₹${booking.total_amount.toLocaleString('en-IN')}</td></tr>
            </table>
          </div>
          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:24px;margin-bottom:24px;">
            <h3 style="margin:0 0 12px;font-size:16px;color:#065f46;font-weight:600;">💰 Refund Decision</h3>
            <p style="margin:0 0 8px;font-size:14px;"><strong>Policy Applied:</strong> ${refund.tier}</p>
            <p style="margin:0;font-size:24px;font-weight:800;color:${refundBadgeColor};">
              Refund: ₹${refund.refundAmount.toLocaleString('en-IN')} (${refund.percentage}%)
            </p>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
  `;

  sendEmail({
    to: ownerEmail,
    subject: `[TurfBook] Booking Cancellation – Refund Action Required | ${booking.turf?.name || 'Your Turf'}`,
    text: `Booking cancelled by ${userName}. Amount: ₹${booking.total_amount}. Refund: ${refund.percentage}% = ₹${refund.refundAmount}.`,
    html: emailHtml,
  }).catch((err) => console.error('Refund email failed:', err));

  res.json({
    success: true,
    booking: formatBooking(booking),
    refund: {
      percentage: refund.percentage,
      refundAmount: refund.refundAmount,
      tier: refund.tier,
    },
  });
});

// @desc    Get all bookings (admin)
// @route   GET /api/bookings/admin/all
exports.getAllBookings = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  
  let query = supabase
    .from('bookings')
    .select('*, turf:turfs(id, name, address), user:users(id, name, email, phone)', { count: 'exact' });

  if (status) query = query.eq('status', status);

  const from = (Number(page) - 1) * Number(limit);
  const to = from + Number(limit) - 1;

  query = query.order('created_at', { ascending: false }).range(from, to);

  const { data: bookings, count, error } = await query;

  res.json({ 
    success: true, 
    bookings: bookings ? bookings.map(formatBooking) : [], 
    total: count || 0, 
    totalPages: Math.ceil((count || 0) / Number(limit)) 
  });
});
