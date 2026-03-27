const supabase = require('../config/supabase');
const { asyncHandler } = require('../utils/helpers');

// @desc    Get admin dashboard stats
// @route   GET /api/admin/stats
exports.getStats = asyncHandler(async (req, res) => {
  const [
    { count: totalUsers },
    { count: totalTurfs },
    { count: totalBookings },
    { count: totalReviews }
  ] = await Promise.all([
    supabase.from('users').select('*', { count: 'exact', head: true }),
    supabase.from('turfs').select('*', { count: 'exact', head: true }),
    supabase.from('bookings').select('*', { count: 'exact', head: true }),
    supabase.from('reviews').select('*', { count: 'exact', head: true })
  ]);

  // For total revenue and stats, get all completed/confirmed bookings
  const { data: revenueData } = await supabase
    .from('bookings')
    .select('total_amount, status, created_at')
    .in('status', ['confirmed', 'completed']);

  let totalRevenue = 0;
  if (revenueData) {
    totalRevenue = revenueData.reduce((acc, b) => acc + Number(b.total_amount || 0), 0);
  }

  // Get status breakdown
  const { data: allBookings } = await supabase.from('bookings').select('status');
  const bookingsByStatus = {};
  if (allBookings) {
    allBookings.forEach(b => {
      bookingsByStatus[b.status] = (bookingsByStatus[b.status] || 0) + 1;
    });
  }

  // Recent bookings
  const { data: recentBookings } = await supabase
    .from('bookings')
    .select('*, turf:turfs(id, name), user:users(id, name, email)')
    .order('created_at', { ascending: false })
    .limit(5);

  // Recent users
  const { data: recentUsers } = await supabase
    .from('users')
    .select('id, name, email, role, created_at')
    .order('created_at', { ascending: false })
    .limit(5);

  // Monthly revenue logic (memory grouping for simplicity since RPC not defined)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  
  const { data: last6Mo } = await supabase
    .from('bookings')
    .select('created_at, total_amount')
    .in('status', ['confirmed', 'completed'])
    .gte('created_at', sixMonthsAgo.toISOString());

  const tempRevenue = {};
  if (last6Mo) {
    last6Mo.forEach(b => {
      const date = new Date(b.created_at);
      const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
      if (!tempRevenue[key]) tempRevenue[key] = { revenue: 0, count: 0 };
      tempRevenue[key].revenue += Number(b.total_amount);
      tempRevenue[key].count += 1;
    });
  }
  
  const monthlyRevenue = Object.keys(tempRevenue).map(k => {
    const [year, month] = k.split('-');
    return {
      _id: { year: Number(year), month: Number(month) },
      revenue: tempRevenue[k].revenue,
      count: tempRevenue[k].count
    };
  }).sort((a, b) => {
    if (a._id.year !== b._id.year) return a._id.year - b._id.year;
    return a._id.month - b._id.month;
  });

  res.json({
    success: true,
    stats: {
      totalUsers: totalUsers || 0,
      totalTurfs: totalTurfs || 0,
      totalBookings: totalBookings || 0,
      totalReviews: totalReviews || 0,
      totalRevenue,
      bookingsByStatus,
      recentBookings: recentBookings || [],
      recentUsers: recentUsers || [],
      monthlyRevenue,
    },
  });
});

// @desc    Get all users
// @route   GET /api/admin/users
exports.getUsers = asyncHandler(async (req, res) => {
  const { search, role, page = 1, limit = 20 } = req.query;

  let query = supabase.from('users').select('id, name, email, role, created_at, avatar, phone', { count: 'exact' });

  if (search) {
    query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
  }
  if (role) {
    query = query.eq('role', role);
  }

  const from = (Number(page) - 1) * Number(limit);
  const to = from + Number(limit) - 1;

  query = query.order('created_at', { ascending: false }).range(from, to);

  const { data: users, count, error } = await query;

  res.json({ 
    success: true, 
    users: users ? users.map(u => ({ ...u, _id: u.id })) : [], 
    total: count || 0, 
    totalPages: Math.ceil((count || 0) / Number(limit)), 
    page: Number(page) 
  });
});

// @desc    Update user role
// @route   PUT /api/admin/users/:id/role
exports.updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!['user', 'admin'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Invalid role' });
  }

  const { data: user, error } = await supabase
    .from('users')
    .update({ role })
    .eq('id', req.params.id)
    .select('id, name, email, role, created_at, avatar, phone')
    .single();

  if (error || !user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  res.json({ success: true, user: { ...user, _id: user.id } });
});

// @desc    Delete user
// @route   DELETE /api/admin/users/:id
exports.deleteUser = asyncHandler(async (req, res) => {
  const { data: user } = await supabase.from('users').select('role').eq('id', req.params.id).single();
  
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  if (user.role === 'admin') {
    return res.status(400).json({ success: false, message: 'Cannot delete an admin user' });
  }

  await supabase.from('users').delete().eq('id', req.params.id);
  res.json({ success: true, message: 'User deleted' });
});

// @desc    Update booking status
// @route   PUT /api/admin/bookings/:id/status
exports.updateBookingStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }

  const { data: booking, error } = await supabase
    .from('bookings')
    .update({ status })
    .eq('id', req.params.id)
    .select('*, turf:turfs(id, name, address), user:users(id, name, email, phone)')
    .single();

  if (error || !booking) {
    return res.status(404).json({ success: false, message: 'Booking not found' });
  }

  // Format mapping
  booking._id = booking.id;
  booking.timeSlots = booking.time_slots;
  booking.totalAmount = booking.total_amount;

  res.json({ success: true, booking });
});

// @desc    Get all reviews (admin)
// @route   GET /api/admin/reviews
exports.getReviews = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;

  const from = (Number(page) - 1) * Number(limit);
  const to = from + Number(limit) - 1;

  const { data: reviews, count } = await supabase
    .from('reviews')
    .select('*, user:users(id, name, email, avatar), turf:turfs(id, name, address)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  const formattedReviews = reviews ? reviews.map(r => ({ ...r, _id: r.id })) : [];

  res.json({ 
    success: true, 
    reviews: formattedReviews, 
    total: count || 0, 
    totalPages: Math.ceil((count || 0) / Number(limit)) 
  });
});

// @desc    Delete review (admin)
// @route   DELETE /api/admin/reviews/:id
exports.deleteReview = asyncHandler(async (req, res) => {
  const { error } = await supabase.from('reviews').delete().eq('id', req.params.id);
  
  if (error) {
    return res.status(404).json({ success: false, message: 'Review not found or delete fail' });
  }

  res.json({ success: true, message: 'Review deleted' });
});
