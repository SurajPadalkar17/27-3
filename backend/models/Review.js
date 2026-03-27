const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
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
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: [true, 'Review comment is required'],
      maxlength: [500, 'Comment cannot exceed 500 characters'],
      trim: true,
    },
  },
  { timestamps: true }
);

// One review per user per turf
reviewSchema.index({ user: 1, turf: 1 }, { unique: true });

// Update turf rating after saving a review
reviewSchema.statics.calculateAverageRating = async function (turfId) {
  const stats = await this.aggregate([
    { $match: { turf: turfId } },
    { $group: { _id: '$turf', avgRating: { $avg: '$rating' }, numReviews: { $sum: 1 } } },
  ]);

  const Turf = mongoose.model('Turf');
  if (stats.length > 0) {
    await Turf.findByIdAndUpdate(turfId, {
      'rating.average': Math.round(stats[0].avgRating * 10) / 10,
      'rating.count': stats[0].numReviews,
    });
  } else {
    await Turf.findByIdAndUpdate(turfId, { 'rating.average': 0, 'rating.count': 0 });
  }
};

reviewSchema.post('save', function () {
  this.constructor.calculateAverageRating(this.turf);
});

module.exports = mongoose.model('Review', reviewSchema);
