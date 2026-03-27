const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    turf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Turf',
      required: true,
    },
    date: {
      type: Date,
      required: [true, 'Booking date is required'],
    },
    timeSlots: [
      {
        start: { type: String, required: true },
        end: { type: String, required: true },
      },
    ],
    playerCount: {
      type: Number,
      default: 1,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed'],
      default: 'pending',
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
    },
    notes: {
      type: String,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

// Prevent double booking for same turf/date/slot
bookingSchema.index({ turf: 1, date: 1, 'timeSlots.start': 1 });

module.exports = mongoose.model('Booking', bookingSchema);
