const supabase = require('../config/supabase');
const { asyncHandler, generateTimeSlots } = require('../utils/helpers');

// Helper to format turf object like Mongoose document
const formatTurf = (turf) => {
  if (!turf) return null;
  return {
    ...turf,
    _id: turf.id,
    sportTypes: turf.sport_types,
    surfaceType: turf.surface_type,
    pricePerHour: turf.price_per_hour,
    operatingHours: turf.operating_hours,
    rating: {
      average: turf.rating_avg,
      count: turf.rating_count
    },
    owner: typeof turf.owner_id === 'object' ? turf.owner_id : { _id: turf.owner_id, name: turf.owner_id?.name || 'Owner' }
  };
};

// @desc    Get all turfs with filters
// @route   GET /api/turfs
exports.getTurfs = asyncHandler(async (req, res) => {
  const {
    city,
    sport,
    surface,
    amenities,
    minPrice,
    maxPrice,
    rating,
    search,
    sort,
    page = 1,
    limit = 12,
  } = req.query;

  let query = supabase.from('turfs').select('*, owner:users(id, name)', { count: 'exact' }).eq('is_active', true);

  if (city) {
    query = query.ilike('address->>city', `%${city}%`);
  }

  if (sport) {
    const sports = sport.split(',');
    query = query.overlaps('sport_types', sports);
  }

  if (surface) {
    query = query.eq('surface_type', surface);
  }

  if (minPrice) {
    query = query.gte('price_per_hour', Number(minPrice));
  }
  
  if (maxPrice) {
    query = query.lte('price_per_hour', Number(maxPrice));
  }

  if (rating) {
    query = query.gte('rating_avg', Number(rating));
  }

  // Basic search matching name or city
  if (search) {
    query = query.or(`name.ilike.%${search}%,address->>city.ilike.%${search}%`);
  }

  // Sorting
  if (sort === 'price-low') query = query.order('price_per_hour', { ascending: true });
  else if (sort === 'price-high') query = query.order('price_per_hour', { ascending: false });
  else if (sort === 'rating') query = query.order('rating_avg', { ascending: false });
  else if (sort === 'popular') query = query.order('rating_count', { ascending: false });
  else query = query.order('created_at', { ascending: false });

  // Pagination
  const from = (Number(page) - 1) * Number(limit);
  const to = from + Number(limit) - 1;
  query = query.range(from, to);

  const { data: turfs, count, error } = await query;

  if (error) {
    return res.status(500).json({ success: false, message: 'Database query failed', error });
  }

  const formattedTurfs = turfs.map(t => {
     let f = formatTurf(t);
     if (t.owner) f.owner = { _id: t.owner.id, name: t.owner.name };
     return f;
  });

  res.json({
    success: true,
    count: formattedTurfs.length,
    total: count,
    totalPages: Math.ceil((count || 0) / Number(limit)),
    page: Number(page),
    turfs: formattedTurfs,
  });
});

// @desc    Get single turf
// @route   GET /api/turfs/:id
exports.getTurf = asyncHandler(async (req, res) => {
  const { data: turf, error } = await supabase
    .from('turfs')
    .select('*, owner_id:users(id, name, email, phone)')
    .eq('id', req.params.id)
    .single();

  if (error || !turf) {
    return res.status(404).json({ success: false, message: 'Turf not found' });
  }

  res.json({ success: true, turf: formatTurf(turf) });
});

// @desc    Get available slots for a turf on a date
// @route   GET /api/turfs/:id/slots?date=YYYY-MM-DD
exports.getAvailableSlots = asyncHandler(async (req, res) => {
  const { data: turf, error: turfError } = await supabase.from('turfs').select('operating_hours').eq('id', req.params.id).single();
  
  if (turfError || !turf) {
    return res.status(404).json({ success: false, message: 'Turf not found' });
  }

  const { date } = req.query;
  if (!date) {
    return res.status(400).json({ success: false, message: 'Date is required' });
  }

  const allSlots = generateTimeSlots(turf.operating_hours.open, turf.operating_hours.close);

  const { data: bookings } = await supabase
    .from('bookings')
    .select('time_slots')
    .eq('turf_id', req.params.id)
    .eq('date', date)
    .in('status', ['confirmed', 'pending']);

  const bookedSlots = new Set();
  if (bookings) {
    bookings.forEach((b) => {
      b.time_slots.forEach((s) => bookedSlots.add(s.start));
    });
  }

  const slots = allSlots.map((slot) => ({
    ...slot,
    available: !bookedSlots.has(slot.start),
  }));

  res.json({ success: true, slots, date });
});

// @desc    Create turf (admin)
// @route   POST /api/turfs
exports.createTurf = asyncHandler(async (req, res) => {
  const newTurfData = {
    ...req.body,
    owner_id: req.user.id,
    sport_types: req.body.sportTypes || req.body.sport_types,
    surface_type: req.body.surfaceType || req.body.surface_type,
    price_per_hour: req.body.pricePerHour || req.body.price_per_hour,
    operating_hours: req.body.operatingHours || req.body.operating_hours,
  };

  const { data: turf, error } = await supabase
    .from('turfs')
    .insert(newTurfData)
    .select()
    .single();

  if (error) {
    return res.status(400).json({ success: false, message: 'Creation failed', error });
  }

  res.status(201).json({ success: true, turf: formatTurf(turf) });
});

// @desc    Update turf (admin)
// @route   PUT /api/turfs/:id
exports.updateTurf = asyncHandler(async (req, res) => {
  const updateData = {
    ...req.body,
    sport_types: req.body.sportTypes || req.body.sport_types,
    surface_type: req.body.surfaceType || req.body.surface_type,
    price_per_hour: req.body.pricePerHour || req.body.price_per_hour,
    operating_hours: req.body.operatingHours || req.body.operating_hours,
  };

  const { data: turf, error } = await supabase
    .from('turfs')
    .update(updateData)
    .eq('id', req.params.id)
    .select()
    .single();

  if (error || !turf) {
    return res.status(404).json({ success: false, message: 'Turf not found' });
  }

  res.json({ success: true, turf: formatTurf(turf) });
});

// @desc    Delete turf (admin)
// @route   DELETE /api/turfs/:id
exports.deleteTurf = asyncHandler(async (req, res) => {
  const { error } = await supabase
    .from('turfs')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    return res.status(404).json({ success: false, message: 'Turf not found' });
  }

  res.json({ success: true, message: 'Turf deleted' });
});

// @desc    Get featured turfs
// @route   GET /api/turfs/featured
exports.getFeaturedTurfs = asyncHandler(async (req, res) => {
  const { data: turfs } = await supabase
    .from('turfs')
    .select('*')
    .eq('is_active', true)
    .order('rating_avg', { ascending: false })
    .order('rating_count', { ascending: false })
    .limit(8);

  res.json({ success: true, turfs: turfs ? turfs.map(formatTurf) : [] });
});

// @desc    Get cities with turf counts
// @route   GET /api/turfs/cities
exports.getCities = asyncHandler(async (req, res) => {
  const { data: cities, error } = await supabase.rpc('get_cities_count');
  
  if (error || !cities) {
    return res.json({ success: true, cities: [] });
  }

  res.json({ success: true, cities });
});
