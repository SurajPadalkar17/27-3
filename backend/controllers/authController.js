const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { body } = require('express-validator');
const bcrypt = require('bcryptjs');
const supabase = require('../config/supabase');
const { asyncHandler } = require('../utils/helpers');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });
};

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/* Map DB snake_case object to frontend camelCase if needed, but the responses currently just manually build the object */

// @desc    Register user
// @route   POST /api/auth/register
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  const { data: existingUser } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
  if (existingUser) {
    return res.status(400).json({ success: false, message: 'Email already registered' });
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(password, salt);

  const { data: user, error } = await supabase
    .from('users')
    .insert({ name, email, password: hashedPassword, phone })
    .select()
    .single();

  if (error) {
    return res.status(500).json({ success: false, message: 'Failed to create user', error });
  }

  const token = generateToken(user.id);

  res.status(201).json({
    success: true,
    token,
    user: {
      id: user.id,
      _id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
    },
  });
});

// @desc    Login user
// @route   POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const { data: user, error } = await supabase.from('users').select('*').eq('email', email).maybeSingle();
  if (!user || error) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }

  if (!user.password) {
    return res.status(401).json({ success: false, message: 'This account uses Google Sign-In. Please sign in with Google.' });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }

  const token = generateToken(user.id);

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      _id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
    },
  });
});

// @desc    Google Sign-In / Sign-Up
// @route   POST /api/auth/google
exports.googleLogin = asyncHandler(async (req, res) => {
  const { credential } = req.body;

  if (!credential) {
    return res.status(400).json({ success: false, message: 'Google credential is required' });
  }

  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(500).json({ success: false, message: 'Google OAuth is not configured on the server' });
  }

  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid Google token' });
  }

  const payload = ticket.getPayload();
  const { sub: googleId, email, name, picture } = payload;

  let { data: user } = await supabase.from('users').select('*').eq('google_id', googleId).maybeSingle();

  if (!user) {
    let { data: emailUser } = await supabase.from('users').select('*').eq('email', email).maybeSingle();
    if (emailUser) {
      const { data: updatedUser } = await supabase
        .from('users')
        .update({ google_id: googleId, avatar: emailUser.avatar || picture || '' })
        .eq('id', emailUser.id)
        .select()
        .single();
      user = updatedUser;
    } else {
      const { data: newUser } = await supabase
        .from('users')
        .insert({ name, email, google_id: googleId, avatar: picture || '' })
        .select()
        .single();
      user = newUser;
    }
  }

  const token = generateToken(user.id);

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      _id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
    },
  });
});

// @desc    Get current user
// @route   GET /api/auth/me
exports.getMe = asyncHandler(async (req, res) => {
  const user = req.user;
  
  let favoritesArray = [];
  if (user.favorites && user.favorites.length > 0) {
    const { data: favorites } = await supabase
      .from('turfs')
      .select('id, name, images, price_per_hour, address, rating_avg, rating_count')
      .in('id', user.favorites);
      
    if (favorites) {
      // Mapping back to mongoose style returned object
      favoritesArray = favorites.map(t => ({
        _id: t.id,
        id: t.id,
        name: t.name,
        images: t.images,
        pricePerHour: t.price_per_hour,
        address: t.address,
        rating: { average: t.rating_avg, count: t.rating_count }
      }));
    }
  }

  res.json({ 
    success: true, 
    user: {
      id: user.id,
      _id: user.id, // Backwards compatibility for frontend
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
      favorites: favoritesArray
    }
  });
});

// @desc    Update profile
// @route   PUT /api/auth/profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, avatar } = req.body;
  const updates = {};
  if (name) updates.name = name;
  if (phone) updates.phone = phone;
  if (avatar) updates.avatar = avatar;

  const { data: user, error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', req.user.id)
    .select()
    .single();

  if (error) {
    return res.status(400).json({ success: false, message: 'Could not update profile' });
  }

  res.json({ success: true, user: {
    id: user.id,
    _id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    avatar: user.avatar,
  } });
});

// @desc    Toggle favorite turf
// @route   PUT /api/auth/favorites/:turfId
exports.toggleFavorite = asyncHandler(async (req, res) => {
  const turfId = req.params.turfId;
  const user = req.user;
  
  let favorites = user.favorites || [];
  const index = favorites.indexOf(turfId);
  
  if (index > -1) {
    favorites.splice(index, 1);
  } else {
    favorites.push(turfId);
  }

  const { data: updatedUser, error } = await supabase
    .from('users')
    .update({ favorites })
    .eq('id', user.id)
    .select()
    .single();
    
  if (error) {
    return res.status(400).json({ success: false, message: 'Could not update favorites' });
  }

  res.json({ success: true, favorites: updatedUser.favorites });
});

// Validation rules
exports.registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

exports.loginValidation = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];
