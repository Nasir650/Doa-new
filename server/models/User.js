const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot be more than 50 characters']
  },
  lastName: {
    type: String,
    trim: true,
    maxlength: [50, 'Last name cannot be more than 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please enter a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  points: {
    type: Number,
    default: 0,
    min: 0
  },
  votingRights: {
    type: Number,
    default: 1,
    min: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  },
  profileImage: {
    type: String,
    default: null
  },
  bio: {
    type: String,
    maxlength: [500, 'Bio cannot be more than 500 characters']
  },
  socialLinks: {
    twitter: String,
    linkedin: String,
    github: String
  },
  preferences: {
    emailNotifications: {
      type: Boolean,
      default: true
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'auto'
    }
  },
  passwordResetToken: String,
  passwordResetExpires: Date,
  referralCode: {
    type: String,
    unique: true,
    sparse: true // Allows multiple documents to have a null value for this field
  },
  referredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  stats: {
    votingPoints: {
      type: Number,
      default: 0
    },
    contributionPoints: {
      type: Number,
      default: 0
    },
    referralPoints: {
      type: Number,
      default: 0
    },
    referralCount: {
      type: Number,
      default: 0
    },
    totalVotes: {
      type: Number,
      default: 0
    },
    totalContributions: {
      type: Number,
      default: 0
    },
    contributionAmount: {
      type: Number,
      default: 0
    }
  }
  ,
  overrides: {
    points: { type: Number },
    votingRights: { type: Number },
    stats: {
      votingPoints: { type: Number },
      contributionPoints: { type: Number },
      referralPoints: { type: Number },
      totalVotes: { type: Number },
      totalContributions: { type: Number },
      contributionAmount: { type: Number }
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName || ''}`.trim();
});

// Virtual for rank (will be calculated based on points)
userSchema.virtual('rank').get(function() {
  // This will be populated when needed
  return this._rank || null;
});

// Index for better query performance
userSchema.index({ email: 1 });
userSchema.index({ points: -1 });
userSchema.index({ createdAt: -1 });

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();

  try {
    // Hash password with cost of 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Instance method to check password
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw error;
  }
};

// Instance method to create password reset token
userSchema.methods.createPasswordResetToken = function() {
  const resetToken = crypto.randomBytes(32).toString('hex');

  this.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  this.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10 minutes

  return resetToken;
};

// Instance method to update last login
userSchema.methods.updateLastLogin = function() {
  this.lastLogin = new Date();
  return this.save({ validateBeforeSave: false });
};

// Instance method to add points
userSchema.methods.addPoints = function(points, reason = 'Manual addition') {
  this.points += points;
  return this.save();
};

// Instance method to deduct points
userSchema.methods.deductPoints = function(points, reason = 'Manual deduction') {
  this.points = Math.max(0, this.points - points);
  return this.save();
};

// Static method to get leaderboard
userSchema.statics.getLeaderboard = function(limit = 10) {
  return this.find({ isActive: true })
    .select('firstName lastName email points stats createdAt')
    .sort({ points: -1, createdAt: 1 })
    .limit(limit);
};

// Static method to get user stats
userSchema.statics.getUserStats = async function() {
  const stats = await this.aggregate([
    {
      $group: {
        _id: null,
        totalUsers: { $sum: 1 },
        activeUsers: { $sum: { $cond: ['$isActive', 1, 0] } },
        totalPoints: { $sum: '$points' },
        averagePoints: { $avg: '$points' }
      }
    }
  ]);
  
  return stats[0] || {
    totalUsers: 0,
    activeUsers: 0,
    totalPoints: 0,
    averagePoints: 0
  };
};

module.exports = mongoose.model('User', userSchema);
// Instance method to add category points and update stats
userSchema.methods.addCategoryPoints = function(amount, category) {
  const pts = Math.max(0, Number(amount) || 0);
  this.points += pts;
  switch (category) {
    case 'voting':
      this.stats.votingPoints = (this.stats.votingPoints || 0) + pts;
      this.stats.totalVotes = (this.stats.totalVotes || 0) + 1;
      break;
    case 'contributions':
      this.stats.contributionPoints = (this.stats.contributionPoints || 0) + pts;
      this.stats.totalContributions = (this.stats.totalContributions || 0) + 1;
      this.stats.contributionAmount = (this.stats.contributionAmount || 0) + pts;
      break;
    case 'referral':
      this.stats.referralPoints = (this.stats.referralPoints || 0) + pts;
      this.stats.referralCount = (this.stats.referralCount || 0) + 1;
      break;
    default:
      break;
  }
  return this.save();
};