require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Turf = require('./models/Turf');

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Turf.deleteMany({});

    // Create admin user
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@turfbook.com',
      password: 'admin123',
      phone: '9876543210',
      role: 'admin',
    });

    // Create test user
    await User.create({
      name: 'Test User',
      email: 'user@turfbook.com',
      password: 'user123',
      phone: '9876543211',
      role: 'user',
    });

    // Sample turfs
    const turfs = [
      {
        name: 'Green Arena Football Turf',
        description: 'Premium artificial turf with FIFA-standard dimensions. Perfect for 5v5 and 7v7 matches. Floodlit for evening games with excellent drainage.',
        sportTypes: ['football'],
        surfaceType: 'artificial-turf',
        address: { street: '24, MG Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
        images: ['https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=800'],
        pricePerHour: 1500,
        amenities: ['floodlights', 'parking', 'drinking-water', 'locker-rooms', 'first-aid'],
        dimensions: { length: 100, width: 64 },
        operatingHours: { open: '06:00', close: '23:00' },
        rating: { average: 4.5, count: 28 },
        owner: admin._id,
      },
      {
        name: 'StrikeZone Cricket Academy',
        description: 'State-of-the-art cricket nets and practice pitches. Natural grass outfield with multiple practice lanes. Professional coaching available.',
        sportTypes: ['cricket'],
        surfaceType: 'natural-grass',
        address: { street: '12, Stadium Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400002' },
        images: ['https://images.unsplash.com/photo-1531415074968-036ba1b575da?w=800'],
        pricePerHour: 2000,
        amenities: ['floodlights', 'parking', 'showers', 'cafeteria', 'equipment-rental', 'coaching'],
        dimensions: { length: 150, width: 140 },
        operatingHours: { open: '05:00', close: '22:00' },
        rating: { average: 4.7, count: 45 },
        owner: admin._id,
      },
      {
        name: 'Smash Point Badminton Court',
        description: 'Indoor badminton courts with professional-grade flooring. Air-conditioned with proper lighting for competitive play. 4 courts available.',
        sportTypes: ['badminton'],
        surfaceType: 'indoor-court',
        address: { street: '56, Park Street', city: 'Bangalore', state: 'Karnataka', pincode: '560001' },
        images: ['https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800'],
        pricePerHour: 800,
        amenities: ['parking', 'locker-rooms', 'showers', 'drinking-water', 'equipment-rental', 'wifi'],
        dimensions: { length: 13, width: 6 },
        operatingHours: { open: '06:00', close: '22:00' },
        rating: { average: 4.3, count: 32 },
        owner: admin._id,
      },
      {
        name: 'Ace Tennis Club',
        description: 'Professional clay and hard courts available. Ideal for recreational and competitive play. Coaching programs for all skill levels.',
        sportTypes: ['tennis'],
        surfaceType: 'clay',
        address: { street: '89, Race Course', city: 'Delhi', state: 'Delhi', pincode: '110001' },
        images: ['https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800'],
        pricePerHour: 1200,
        amenities: ['floodlights', 'parking', 'locker-rooms', 'showers', 'cafeteria', 'coaching', 'spectator-seating'],
        dimensions: { length: 24, width: 11 },
        operatingHours: { open: '06:00', close: '21:00' },
        rating: { average: 4.6, count: 19 },
        owner: admin._id,
      },
      {
        name: 'Power Play Multi-Sport Arena',
        description: 'Versatile multi-sport facility supporting football, basketball, and volleyball. Synthetic surface with professional-grade equipment.',
        sportTypes: ['football', 'basketball', 'volleyball', 'multi-sport'],
        surfaceType: 'synthetic',
        address: { street: '3, Industrial Area', city: 'Pune', state: 'Maharashtra', pincode: '411001' },
        images: ['https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800'],
        pricePerHour: 1800,
        amenities: ['floodlights', 'parking', 'locker-rooms', 'showers', 'first-aid', 'drinking-water', 'scoreboard', 'spectator-seating'],
        dimensions: { length: 105, width: 68 },
        operatingHours: { open: '05:00', close: '23:00' },
        rating: { average: 4.8, count: 56 },
        owner: admin._id,
      },
      {
        name: 'Goal Post Futsal Arena',
        description: 'Indoor futsal arena with high-quality artificial turf. Perfect for fast-paced 5-a-side games. Weekend tournament slots available.',
        sportTypes: ['football'],
        surfaceType: 'artificial-turf',
        address: { street: '7, IT Park', city: 'Hyderabad', state: 'Telangana', pincode: '500001' },
        images: ['https://images.unsplash.com/photo-1459865264687-595d652de67e?w=800'],
        pricePerHour: 1000,
        amenities: ['floodlights', 'parking', 'drinking-water', 'first-aid', 'wifi'],
        dimensions: { length: 40, width: 20 },
        operatingHours: { open: '06:00', close: '00:00' },
        rating: { average: 4.2, count: 38 },
        owner: admin._id,
      },
      {
        name: 'Net Master Volleyball Court',
        description: 'Beach-style outdoor volleyball courts with fine sand surface. Perfect for recreational and semi-professional matches.',
        sportTypes: ['volleyball'],
        surfaceType: 'natural-grass',
        address: { street: '21, Beach Road', city: 'Chennai', state: 'Tamil Nadu', pincode: '600001' },
        images: ['https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=800'],
        pricePerHour: 600,
        amenities: ['parking', 'drinking-water', 'showers', 'first-aid'],
        dimensions: { length: 18, width: 9 },
        operatingHours: { open: '06:00', close: '20:00' },
        rating: { average: 4.0, count: 14 },
        owner: admin._id,
      },
      {
        name: 'Dunk City Basketball Court',
        description: 'Full-size indoor basketball court with professional hardwood flooring. Adjustable hoops, electronic scoreboard, and proper bleacher seating.',
        sportTypes: ['basketball'],
        surfaceType: 'indoor-court',
        address: { street: '45, Sports Complex', city: 'Bangalore', state: 'Karnataka', pincode: '560002' },
        images: ['https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800'],
        pricePerHour: 1400,
        amenities: ['floodlights', 'parking', 'locker-rooms', 'showers', 'scoreboard', 'spectator-seating', 'drinking-water'],
        dimensions: { length: 28, width: 15 },
        operatingHours: { open: '07:00', close: '22:00' },
        rating: { average: 4.4, count: 22 },
        owner: admin._id,
      },
    ];

    await Turf.create(turfs);

    console.log('✅ Seed data created successfully!');
    console.log('Admin: admin@turfbook.com / admin123');
    console.log('User:  user@turfbook.com / user123');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedData();
