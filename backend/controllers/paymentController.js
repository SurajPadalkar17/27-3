const crypto = require('crypto');
const defaultRazorpay = require('../config/razorpay');
const Razorpay = require('razorpay');
const supabase = require('../config/supabase');
const sendEmail = require('../utils/sendEmail');
const { asyncHandler } = require('../utils/helpers');

// @desc    Create Razorpay order
// @route   POST /api/payments/create-order
exports.createOrder = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;

  const { data: booking, error } = await supabase
    .from('bookings')
    .select('*, turf:turfs(id, name, razorpay_key_id, razorpay_key_secret)')
    .eq('id', bookingId)
    .single();

  if (error || !booking) {
    return res.status(404).json({ success: false, message: 'Booking not found' });
  }

  if (booking.user_id !== req.user.id) {
    return res.status(403).json({ success: false, message: 'Not authorized' });
  }

  const options = {
    amount: booking.total_amount * 100, // in paise
    currency: 'INR',
    receipt: `booking_${booking.id}`,
    notes: {
      bookingId: booking.id,
      turfName: booking.turf.name,
    },
  };

  const instance = (booking.turf.razorpay_key_id && booking.turf.razorpay_key_secret)
    ? new Razorpay({ key_id: booking.turf.razorpay_key_id, key_secret: booking.turf.razorpay_key_secret })
    : defaultRazorpay;

  if (!instance) {
    return res.status(400).json({ success: false, message: 'Razorpay keys not configured.' });
  }

  const order = await instance.orders.create(options);

  const { data: payment, error: pError } = await supabase
    .from('payments')
    .insert({
      booking_id: booking.id,
      user_id: req.user.id,
      razorpay_order_id: order.id,
      amount: booking.total_amount,
    })
    .select()
    .single();

  await supabase
    .from('bookings')
    .update({ payment_id: payment.id })
    .eq('id', booking.id);

  res.json({
    success: true,
    order: {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
    },
    key: booking.turf.razorpay_key_id || process.env.RAZORPAY_KEY_ID,
  });
});

// @desc    Verify payment signature
// @route   POST /api/payments/verify
exports.verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  const { data: payment } = await supabase
    .from('payments')
    .select('*, booking:bookings(id, date, time_slots, turf:turfs(name, owner_email, owner_phone, razorpay_key_secret))')
    .eq('razorpay_order_id', razorpay_order_id)
    .single();

  if (!payment) {
    return res.status(404).json({ success: false, message: 'Payment not found' });
  }

  const secret = payment.booking.turf.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET;

  const body = razorpay_order_id + '|' + razorpay_payment_id;
  const expectedSignature = crypto.createHmac('sha256', secret).update(body).digest('hex');

  if (expectedSignature !== razorpay_signature) {
    return res.status(400).json({ success: false, message: 'Payment verification failed' });
  }

  await supabase
    .from('payments')
    .update({
      razorpay_payment_id,
      razorpay_signature,
      status: 'paid'
    })
    .eq('id', payment.id);

  await supabase.from('bookings').update({ status: 'confirmed' }).eq('id', payment.booking.id);

  const { data: user } = await supabase.from('users').select('*').eq('id', payment.user_id).single();

  const bookingCode = `TRF-${payment.booking.id.substring(0, 5).toUpperCase()}`;
  const dateOptions = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
  const formattedDate = new Date(payment.booking.date).toLocaleDateString('en-IN', dateOptions);
  let timings = '';
  if (payment.booking.time_slots) {
    timings = payment.booking.time_slots.map(t => \`\${t.start} to \${t.end}\`).join(', ');
  }

  // Email to User
  await sendEmail({
    to: user.email,
    subject: `✅ TurfBook – Booking Confirmed at ${payment.booking.turf.name}`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #f4f6fb; padding: 32px 16px;">
        <div style="background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
          <div style="background: linear-gradient(135deg, #00d4aa 0%, #00a884 100%); padding: 32px; text-align: center;">
            <h1 style="color: #fff; margin: 0; font-size: 26px; font-weight: 800;">🏟️ TurfBook</h1>
            <p style="color: rgba(255,255,255,0.88); margin: 8px 0 0; font-size: 15px;">Your booking is confirmed!</p>
          </div>
          <div style="padding: 32px;">
            <p style="font-size: 16px; color: #333; margin-bottom: 24px;">Hi <strong>${user.name}</strong> 👋,</p>
            <p style="font-size: 15px; color: #555;">Your payment of <strong style="color: #00a884;">₹${payment.amount}</strong> was successful.</p>
            <div style="background: #f0fdf9; border: 1.5px solid #00d4aa; border-radius: 12px; padding: 20px 24px; margin: 24px 0;">
              <p style="margin: 0 0 6px; font-size: 12px; color: #888; letter-spacing: 1px; text-transform: uppercase;">Your Booking Code</p>
              <p style="margin: 0; font-size: 30px; font-weight: 800; letter-spacing: 5px; color: #00a884; font-family: monospace;">${bookingCode}</p>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #444;">
              <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #888;">Turf</td><td style="padding: 10px 0; font-weight: 600; text-align: right;">${payment.booking.turf.name}</td></tr>
              <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #888;">Date</td><td style="padding: 10px 0; font-weight: 600; text-align: right;">${formattedDate}</td></tr>
              <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #888;">Time</td><td style="padding: 10px 0; font-weight: 600; text-align: right;">${timings}</td></tr>
              <tr><td style="padding: 10px 0; color: #888;">Amount Paid</td><td style="padding: 10px 0; font-weight: 800; text-align: right; color: #00a884;">₹${payment.amount}</td></tr>
            </table>
          </div>
        </div>
      </div>
    `,
  });

  // Email to Turf Owner
  if (payment.booking.turf.owner_email) {
    await sendEmail({
      to: payment.booking.turf.owner_email,
      subject: `💰 TurfBook – New Booking Received! (${bookingCode})`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #f4f6fb; padding: 32px 16px;">
          <div style="background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
            <div style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); padding: 32px; text-align: center;">
              <h1 style="color: #00d4aa; margin: 0; font-size: 26px; font-weight: 800;">🏟️ TurfBook</h1>
              <p style="color: rgba(255,255,255,0.7); margin: 8px 0 0; font-size: 15px;">New booking confirmed & payment received!</p>
            </div>
            <div style="padding: 32px;">
              <p style="font-size: 15px; color: #555;">Hello Turf Owner, you have a <strong>new confirmed booking</strong> at your turf:</p>
              <div style="background: #fff8e1; border: 1.5px solid #ffc107; border-radius: 12px; padding: 20px 24px; margin: 24px 0; text-align: center;">
                <p style="margin: 0; font-size: 28px; font-weight: 800; letter-spacing: 5px; color: #f57c00; font-family: monospace;">${bookingCode}</p>
              </div>
              <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #444;">
                <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #888;">Customer</td><td style="padding: 10px 0; font-weight: 600; text-align: right;">${user.name}</td></tr>
                <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #888;">Date</td><td style="padding: 10px 0; font-weight: 600; text-align: right;">${formattedDate}</td></tr>
                <tr style="border-bottom: 1px solid #eee;"><td style="padding: 10px 0; color: #888;">Time</td><td style="padding: 10px 0; font-weight: 600; text-align: right;">${timings}</td></tr>
                <tr><td style="padding: 10px 0; color: #888;">Amount</td><td style="padding: 10px 0; font-weight: 800; text-align: right; color: #00a884;">₹${payment.amount}</td></tr>
              </table>
            </div>
          </div>
        </div>
      `,
    });
  }

  res.json({ success: true, message: 'Payment verified successfully' });
});

// @desc    Get payment details
// @route   GET /api/payments/:id
exports.getPayment = asyncHandler(async (req, res) => {
  const { data: payment, error } = await supabase
    .from('payments')
    .select('*, booking:bookings(*), user:users(name, email)')
    .eq('id', req.params.id)
    .single();

  if (error || !payment) return res.status(404).json({ success: false, message: 'Payment not found' });

  res.json({ success: true, payment });
});
