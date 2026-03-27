const supabase = require('../config/supabase');
const { asyncHandler } = require('../utils/helpers');

// @desc    Get reviews for a turf
// @route   GET /api/reviews/turf/:turfId
exports.getTurfReviews = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;

  const from = (Number(page) - 1) * Number(limit);
  const to = from + Number(limit) - 1;

  const { data: reviews, count, error } = await supabase
    .from('reviews')
    .select('*, user:users(id, name, avatar)', { count: 'exact' })
    .eq('turf_id', req.params.turfId)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch reviews' });
  }

  res.json({ 
    success: true, 
    reviews, 
    total: count || 0, 
    totalPages: Math.ceil((count || 0) / Number(limit)) 
  });
});

// @desc    Create a review
// @route   POST /api/reviews
exports.createReview = asyncHandler(async (req, res) => {
  const { turfId, rating, comment } = req.body;

  // Check if user has booked this turf
  const { data: hasBooked } = await supabase
    .from('bookings')
    .select('id')
    .eq('user_id', req.user.id)
    .eq('turf_id', turfId)
    .in('status', ['confirmed', 'completed'])
    .limit(1);

  if (!hasBooked || hasBooked.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'You can only review turfs you have booked',
    });
  }

  // Check for existing review
  const { data: existing } = await supabase
    .from('reviews')
    .select('id')
    .eq('user_id', req.user.id)
    .eq('turf_id', turfId)
    .maybeSingle();

  if (existing) {
    return res.status(400).json({ success: false, message: 'You have already reviewed this turf' });
  }

  // Insert review (Trigger handles updating turf's average automatically!)
  const { data: review, error } = await supabase
    .from('reviews')
    .insert({
      user_id: req.user.id,
      turf_id: turfId,
      rating,
      comment,
    })
    .select('*, user:users(id, name, avatar)')
    .single();

  if (error) {
    return res.status(500).json({ success: false, message: 'Could not create review' });
  }

  res.status(201).json({ success: true, review });
});

// @desc    Delete review
// @route   DELETE /api/reviews/:id
exports.deleteReview = asyncHandler(async (req, res) => {
  const { data: review } = await supabase
    .from('reviews')
    .select('*')
    .eq('id', req.params.id)
    .single();

  if (!review) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }

  if (review.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Not authorized' });
  }

  const { error } = await supabase.from('reviews').delete().eq('id', req.params.id);

  if (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete' });
  }

  res.json({ success: true, message: 'Review deleted' });
});
