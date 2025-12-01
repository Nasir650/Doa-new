const express = require('express');
const { body, validationResult, query } = require('express-validator');
const User = require('../models/User');
const { auth, adminAuth, ownerOrAdmin } = require('../middleware/auth');
const jwt = require('jsonwebtoken');

global.__UsersStreamClients = global.__UsersStreamClients || new Set();
global.__broadcastUsersUpdate = global.__broadcastUsersUpdate || function(payload) {
  const msg = payload || { type: 'users_updated' };
  try {
    for (const res of global.__UsersStreamClients) {
      res.write(`data: ${JSON.stringify(msg)}\n\n`);
    }
  } catch (_) {}
  try { global.__wsBroadcast && global.__wsBroadcast(msg); } catch (_) {}
};

const router = express.Router();

// @route   GET /api/users
// @desc    Get all users (admin only)
// @access  Private/Admin
router.get('/', adminAuth, [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('search')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search term must be between 1 and 100 characters'),
  
  query('role')
    .optional()
    .isIn(['user', 'moderator', 'admin'])
    .withMessage('Role must be user, moderator, or admin'),
  
  query('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be active or inactive'),
  
  query('sortBy')
    .optional()
    .isIn(['createdAt', 'firstName', 'lastName', 'email', 'points.total', 'lastLogin'])
    .withMessage('Invalid sort field'),
  
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const {
      page = 1,
      limit = 20,
      search,
      role,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (role) {
      filter.role = role;
    }
    
    if (status) {
      filter.isActive = status === 'active';
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get users with pagination
    const users = await User.find(filter)
      .select('-password')
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await User.countDocuments(filter);
    const totalPages = Math.ceil(total / parseInt(limit));

  res.json({
    success: true,
    data: {
      users: users.map(u => {
        const obj = u.toObject();
        const ov = obj.overrides || {};
        obj.points = ov.points ?? obj.points;
        obj.votingRights = ov.votingRights ?? obj.votingRights;
        const s = obj.stats || {};
        const os = ov.stats || {};
        obj.stats = {
          ...s,
          votingPoints: os.votingPoints ?? s.votingPoints ?? 0,
          contributionPoints: os.contributionPoints ?? s.contributionPoints ?? s.contributionAmount ?? 0,
          referralPoints: os.referralPoints ?? s.referralPoints ?? 0,
          referralCount: os.referralCount ?? s.referralCount ?? 0,
          totalVotes: os.totalVotes ?? s.totalVotes ?? 0,
          totalContributions: os.totalContributions ?? s.totalContributions ?? 0,
          contributionAmount: os.contributionAmount ?? s.contributionAmount ?? 0,
        };
        return obj;
      }),
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalUsers: total,
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      }
    }
  });

  try { global.__broadcastUsersUpdate({ type: 'users_fetched' }); } catch (_) {}

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching users'
    });
  }
});

// @route   GET /api/users/leaderboard
// @desc    Get user leaderboard
// @access  Public
router.get('/leaderboard', [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('type')
    .optional()
    .isIn(['total', 'voting', 'contributions'])
    .withMessage('Type must be total, voting, or contributions')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { limit = 50, type = 'total' } = req.query;

    // Get leaderboard based on type
    const leaderboardDocs = await User.getLeaderboard(parseInt(limit), type);
    const leaderboard = leaderboardDocs.map(u => {
      const obj = u.toObject();
      const ov = obj.overrides || {};
      obj.points = ov.points ?? obj.points;
      const s = obj.stats || {};
      const os = ov.stats || {};
      obj.stats = {
        ...s,
        votingPoints: os.votingPoints ?? s.votingPoints ?? 0,
        contributionPoints: os.contributionPoints ?? s.contributionPoints ?? s.contributionAmount ?? 0,
        referralPoints: os.referralPoints ?? s.referralPoints ?? 0,
        referralCount: os.referralCount ?? s.referralCount ?? 0,
        totalVotes: os.totalVotes ?? s.totalVotes ?? 0,
        totalContributions: os.totalContributions ?? s.totalContributions ?? 0,
        contributionAmount: os.contributionAmount ?? s.contributionAmount ?? 0,
      };
      return obj;
    });

    res.json({
      success: true,
      data: {
        leaderboard,
        type,
        count: leaderboard.length
      }
    });

  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching leaderboard'
    });
  }
});

// @route   GET /api/users/stats
// @desc    Get user statistics (admin only)
// @access  Private/Admin
router.get('/stats', adminAuth, async (req, res) => {
  try {
    const stats = await User.getUserStats();

    res.json({
      success: true,
      data: {
        stats
      }
    });

  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user statistics'
    });
  }
});

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Private (own profile or admin)
router.get('/:id', ownerOrAdmin(), async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    let obj = user.toObject();
    const original = String(req.query.original || '') === 'true';
    if (!original) {
      const ov = obj.overrides || {};
      obj.points = ov.points ?? obj.points;
      obj.votingRights = ov.votingRights ?? obj.votingRights;
      const s = obj.stats || {};
      const os = ov.stats || {};
      obj.stats = {
        ...s,
        votingPoints: os.votingPoints ?? s.votingPoints ?? 0,
        contributionPoints: os.contributionPoints ?? s.contributionPoints ?? s.contributionAmount ?? 0,
        referralPoints: os.referralPoints ?? s.referralPoints ?? 0,
        referralCount: os.referralCount ?? s.referralCount ?? 0,
        totalVotes: os.totalVotes ?? s.totalVotes ?? 0,
        totalContributions: os.totalContributions ?? s.totalContributions ?? 0,
        contributionAmount: os.contributionAmount ?? s.contributionAmount ?? 0,
      };
    }
    res.json({ success: true, data: { user: obj } });

  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user'
    });
  }
});

// @route   PUT /api/users/:id/overrides
// @desc    Set admin overrides for user stats/points (admin only)
// @access  Private/Admin
router.put('/:id/overrides', adminAuth, [
  body('points').optional().isInt({ min: 0 }),
  body('votingRights').optional().isInt({ min: 0, max: 10 }),
  body('stats').optional().isObject(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }
    const { id } = req.params;
    const { points, votingRights, stats } = req.body;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const ov = user.overrides || {};
    if (typeof points !== 'undefined') ov.points = Number(points);
    if (typeof votingRights !== 'undefined') ov.votingRights = Number(votingRights);
    if (stats && typeof stats === 'object') {
      ov.stats = { ...(ov.stats || {}), ...stats };
    }
    user.overrides = ov;
    await user.save();
    try { global.__broadcastUsersUpdate({ type: 'user_overrides_updated', id }); } catch (_) {}
    res.json({ success: true, message: 'Overrides saved', data: { user: await User.findById(id).select('-password') } });
  } catch (error) {
    console.error('Set overrides error:', error);
    res.status(500).json({ success: false, message: 'Server error while saving overrides' });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user (admin only)
// @access  Private/Admin
router.put('/:id', ownerOrAdmin(), [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('First name can only contain letters and spaces'),
  
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('Last name can only contain letters and spaces'),
  
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  

  
  body('votingRights')
    .optional()
    .isInt({ min: 0, max: 10 })
    .withMessage('Voting rights must be between 0 and 10'),
  
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Bio cannot exceed 500 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const updates = req.body;

    // Check if user exists
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if email is being updated and if it's already taken
    if (updates.email && updates.email !== user.email) {
      const existingUser = await User.findOne({ email: updates.email });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Email is already taken'
        });
      }
    }

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

  res.json({
    success: true,
    message: 'User updated successfully',
    data: {
      user: updatedUser
    }
  });

  try { global.__broadcastUsersUpdate({ type: 'user_updated', id }); } catch (_) {}

  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating user'
    });
  }
});

// @route   PUT /api/users/:id/points
// @desc    Add or deduct points from user (admin only)
// @access  Private/Admin
router.put('/:id/points', adminAuth, [
  body('amount')
    .isNumeric()
    .withMessage('Amount must be a number'),
  
  body('type')
    .isIn(['add', 'deduct'])
    .withMessage('Type must be add or deduct'),
  
  body('category')
    .optional()
    .isIn(['voting', 'contributions', 'bonus', 'penalty'])
    .withMessage('Category must be voting, contributions, bonus, or penalty'),
  
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Reason cannot exceed 200 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { amount, type, category = 'bonus', reason } = req.body;

    // Check if user exists
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Add or deduct points
    const pointsAmount = Math.abs(parseFloat(amount));
    
    if (type === 'add') {
      await user.addPoints(pointsAmount, category);
    } else {
      await user.deductPoints(pointsAmount, category);
    }

    // Get updated user
    const updatedUser = await User.findById(id).select('-password');

  res.json({
    success: true,
    message: `Points ${type === 'add' ? 'added' : 'deducted'} successfully`,
    data: {
      user: updatedUser,
      transaction: {
        amount: type === 'add' ? pointsAmount : -pointsAmount,
        category,
        reason,
        performedBy: req.user.id,
        timestamp: new Date()
      }
    }
  });

  try { global.__broadcastUsersUpdate({ type: 'user_points_updated', id }); } catch (_) {}

  } catch (error) {
    console.error('Update points error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating points'
    });
  }
});

// @route   PUT /api/users/:id/voting-rights
// @desc    Update user voting rights (admin only)
// @access  Private/Admin
router.put('/:id/voting-rights', adminAuth, [
  body('votingRights')
    .isInt({ min: 0, max: 10 })
    .withMessage('Voting rights must be between 0 and 10'),
  
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Reason cannot exceed 200 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { votingRights, reason } = req.body;

    // Check if user exists
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update voting rights
    const previousRights = user.votingRights;
    user.votingRights = votingRights;
    await user.save();

  res.json({
    success: true,
    message: 'Voting rights updated successfully',
    data: {
      user: await User.findById(id).select('-password'),
      change: {
        from: previousRights,
        to: votingRights,
        reason,
        performedBy: req.user.id,
        timestamp: new Date()
      }
    }
  });

  try { global.__broadcastUsersUpdate({ type: 'user_voting_updated', id }); } catch (_) {}

  } catch (error) {
    console.error('Update voting rights error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating voting rights'
    });
  }
});

// @route   PUT /api/users/:id/status
// @desc    Activate/deactivate user (admin only)
// @access  Private/Admin
router.put('/:id/status', adminAuth, [
  body('isActive')
    .isBoolean()
    .withMessage('isActive must be boolean'),
  
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Reason cannot exceed 200 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { isActive, reason } = req.body;

    // Check if user exists
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from deactivating themselves
    if (id === req.user.id && !isActive) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own account'
      });
    }

    // Update status
    const previousStatus = user.isActive;
    user.isActive = isActive;
    await user.save();

  res.json({
    success: true,
    message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
    data: {
      user: await User.findById(id).select('-password'),
      change: {
        from: previousStatus,
        to: isActive,
        reason,
        performedBy: req.user.id,
        timestamp: new Date()
      }
    }
  });

  try { global.__broadcastUsersUpdate({ type: 'user_status_updated', id }); } catch (_) {}

  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating user status'
    });
  }
});

// @route   DELETE /api/users/:id
// @desc    Delete user (admin only)
// @access  Private/Admin
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if user exists
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from deleting themselves
    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account'
      });
    }

    // Delete user
    await User.findByIdAndDelete(id);

  res.json({
    success: true,
    message: 'User deleted successfully',
    data: {
      deletedUser: {
        id: user._id,
        email: user.email,
        name: `${user.firstName} ${user.lastName}`
      },
      deletedBy: req.user.id,
      deletedAt: new Date()
    }
  });

  try { global.__broadcastUsersUpdate({ type: 'user_deleted', id }); } catch (_) {}

  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting user'
    });
  }
});

router.get('/stream', async (req, res) => {
  const token = req.query.token;
  if (!token) return res.status(401).end();
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (_) {
    return res.status(401).end();
  }
  const role = payload?.user?.role;
  if (role !== 'admin') return res.status(403).end();
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders && res.flushHeaders();
  global.__UsersStreamClients.add(res);
  res.write('data: {"type":"connected"}\n\n');
  req.on('close', () => {
    try { global.__UsersStreamClients.delete(res); } catch (_) {}
  });
});

module.exports = router;