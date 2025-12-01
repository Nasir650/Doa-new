const express = require('express');
const { body, validationResult } = require('express-validator');
const { adminAuth, auth } = require('../middleware/auth');
const Settings = require('../models/Settings');

const router = express.Router();

// Predefined keys for structured data
const SETTING_KEYS = {
  WALLETS: 'wallets',
  CONTRIBUTION_TIMER: 'contribution_timer',
  CONTRIBUTION_ROUNDS: 'contribution_rounds',
  JOIN_APPLICATIONS: 'join_applications',
  ACTIVITY_LOG: 'activity_log'
};

// @route   GET /api/settings/:key
// @desc    Get a specific setting
// @access  Public
router.get('/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const value = await Settings.getSetting(key);

    if (value === null) {
      return res.status(404).json({
        success: false,
        message: `Setting '${key}' not found`,
      });
    }

    res.json({
      success: true,
      data: {
        key,
        value,
      },
    });
  } catch (error) {
    console.error(`Get setting error for key ${req.params.key}:`, error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching setting',
    });
  }
});

// @route   PUT /api/settings/:key
// @desc    Update a specific setting (admin only)
// @access  Private/Admin
router.put('/:key', adminAuth, [
  body('value').notEmpty().withMessage('Value is required'),
  body('description').optional().trim().isLength({ max: 500 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { key } = req.params;
    const { value, description } = req.body;
    const userId = req.user.id;

    const setting = await Settings.setSetting(key, value, userId, description);

    res.json({
      success: true,
      message: `Setting '${key}' updated successfully`,
      data: setting,
    });
  } catch (error) {
    console.error(`Update setting error for key ${req.params.key}:`, error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating setting',
    });
  }
});

// ============ WALLETS API ============

// @route   GET /api/settings/data/wallets
// @desc    Get all wallets
// @access  Public
router.get('/data/wallets', async (req, res) => {
  try {
    const wallets = await Settings.getSetting(SETTING_KEYS.WALLETS) || [];
    res.json({ success: true, data: wallets });
  } catch (error) {
    console.error('Get wallets error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/settings/data/wallets
// @desc    Add a wallet
// @access  Private/Admin
router.post('/data/wallets', adminAuth, async (req, res) => {
  try {
    const wallets = await Settings.getSetting(SETTING_KEYS.WALLETS) || [];
    const wallet = {
      id: Date.now(),
      name: req.body.name || '',
      symbol: (req.body.symbol || '').toUpperCase(),
      address: req.body.address || '',
      network: req.body.network || '',
      qrCode: req.body.qrCode || '',
      isActive: req.body.isActive !== undefined ? !!req.body.isActive : true,
      rate: req.body.rate !== undefined ? Number(req.body.rate) : null,
      createdAt: new Date().toISOString(),
      totalReceived: 0,
      transactionCount: 0
    };
    wallets.push(wallet);
    await Settings.setSetting(SETTING_KEYS.WALLETS, wallets, req.user.id);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'wallets_updated' });
    res.json({ success: true, data: wallet });
  } catch (error) {
    console.error('Add wallet error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/settings/data/wallets/:id
// @desc    Update a wallet
// @access  Private/Admin
router.put('/data/wallets/:id', adminAuth, async (req, res) => {
  try {
    const wallets = await Settings.getSetting(SETTING_KEYS.WALLETS) || [];
    const idx = wallets.findIndex(w => w.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ success: false, message: 'Wallet not found' });
    wallets[idx] = { ...wallets[idx], ...req.body, id: wallets[idx].id };
    await Settings.setSetting(SETTING_KEYS.WALLETS, wallets, req.user.id);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'wallets_updated' });
    res.json({ success: true, data: wallets[idx] });
  } catch (error) {
    console.error('Update wallet error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/settings/data/wallets/:id
// @desc    Delete a wallet
// @access  Private/Admin
router.delete('/data/wallets/:id', adminAuth, async (req, res) => {
  try {
    let wallets = await Settings.getSetting(SETTING_KEYS.WALLETS) || [];
    wallets = wallets.filter(w => w.id !== parseInt(req.params.id));
    await Settings.setSetting(SETTING_KEYS.WALLETS, wallets, req.user.id);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'wallets_updated' });
    res.json({ success: true, message: 'Wallet deleted' });
  } catch (error) {
    console.error('Delete wallet error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ============ CONTRIBUTION TIMER API ============

// @route   GET /api/settings/data/contribution-timer
// @desc    Get contribution timer
// @access  Public
router.get('/data/contribution-timer', async (req, res) => {
  try {
    const timer = await Settings.getSetting(SETTING_KEYS.CONTRIBUTION_TIMER);
    res.json({ success: true, data: timer });
  } catch (error) {
    console.error('Get contribution timer error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/settings/data/contribution-timer
// @desc    Set contribution timer
// @access  Private/Admin
router.put('/data/contribution-timer', adminAuth, async (req, res) => {
  try {
    const timer = {
      name: req.body.name || 'Contribution Window',
      description: req.body.description || '',
      startTime: req.body.startTime || Date.now(),
      endTime: req.body.endTime
    };
    await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_TIMER, timer, req.user.id);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'contribution_timer_updated' });
    res.json({ success: true, data: timer });
  } catch (error) {
    console.error('Set contribution timer error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/settings/data/contribution-timer
// @desc    Clear contribution timer
// @access  Private/Admin
router.delete('/data/contribution-timer', adminAuth, async (req, res) => {
  try {
    await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_TIMER, null, req.user.id);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'contribution_timer_updated' });
    res.json({ success: true, message: 'Timer cleared' });
  } catch (error) {
    console.error('Clear contribution timer error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ============ CONTRIBUTION ROUNDS API ============

// @route   GET /api/settings/data/contribution-rounds
// @desc    Get all contribution rounds
// @access  Public
router.get('/data/contribution-rounds', async (req, res) => {
  try {
    const rounds = await Settings.getSetting(SETTING_KEYS.CONTRIBUTION_ROUNDS) || [];
    res.json({ success: true, data: rounds });
  } catch (error) {
    console.error('Get contribution rounds error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/settings/data/contribution-rounds
// @desc    Add a contribution round
// @access  Private/Admin
router.post('/data/contribution-rounds', adminAuth, async (req, res) => {
  try {
    const rounds = await Settings.getSetting(SETTING_KEYS.CONTRIBUTION_ROUNDS) || [];
    const now = Date.now();
    const durationMs = Number(req.body.durationMs) || 0;
    const round = {
      id: `round_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: req.body.name || 'Contribution Round',
      description: req.body.description || '',
      startTime: now,
      endTime: now + durationMs,
      status: 'running',
      pausedAt: null,
      remainingMs: durationMs,
      createdAt: now,
      updatedAt: now
    };
    rounds.unshift(round);
    await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_ROUNDS, rounds, req.user.id);
    // Also update legacy timer
    await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_TIMER, {
      name: round.name,
      description: round.description,
      startTime: round.startTime,
      endTime: round.endTime
    }, req.user.id);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'contribution_round_updated' });
    res.json({ success: true, data: round });
  } catch (error) {
    console.error('Add contribution round error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/settings/data/contribution-rounds/:id
// @desc    Update a contribution round (pause/resume/stop/edit)
// @access  Private/Admin
router.put('/data/contribution-rounds/:id', adminAuth, async (req, res) => {
  try {
    const rounds = await Settings.getSetting(SETTING_KEYS.CONTRIBUTION_ROUNDS) || [];
    const idx = rounds.findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Round not found' });
    
    const now = Date.now();
    let round = rounds[idx];
    const action = req.body.action;
    
    if (action === 'pause' && round.status === 'running') {
      const remainingMs = Math.max(0, (round.endTime || now) - now);
      round = { ...round, status: 'paused', pausedAt: now, remainingMs, updatedAt: now };
    } else if (action === 'resume' && round.status === 'paused') {
      const endTime = now + (Number(round.remainingMs) || 0);
      round = { ...round, status: 'running', pausedAt: null, startTime: now, endTime, updatedAt: now };
    } else if (action === 'stop') {
      round = { ...round, status: 'stopped', updatedAt: now };
    } else {
      // Regular update
      if (req.body.name !== undefined) round.name = req.body.name;
      if (req.body.description !== undefined) round.description = req.body.description;
      if (req.body.durationHours !== undefined) {
        const ms = Math.max(0, Number(req.body.durationHours)) * 60 * 60 * 1000;
        if (round.status === 'running') {
          round.startTime = now;
          round.endTime = now + ms;
          round.remainingMs = ms;
        } else if (round.status === 'paused') {
          round.remainingMs = ms;
        }
      }
      round.updatedAt = now;
    }
    
    rounds[idx] = round;
    await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_ROUNDS, rounds, req.user.id);
    
    // Update legacy timer
    if (round.status === 'running') {
      await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_TIMER, {
        name: round.name,
        description: round.description,
        startTime: round.startTime,
        endTime: round.endTime
      }, req.user.id);
    } else {
      await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_TIMER, null, req.user.id);
    }
    
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'contribution_round_updated' });
    res.json({ success: true, data: round });
  } catch (error) {
    console.error('Update contribution round error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/settings/data/contribution-rounds/:id
// @desc    Delete a contribution round
// @access  Private/Admin
router.delete('/data/contribution-rounds/:id', adminAuth, async (req, res) => {
  try {
    let rounds = await Settings.getSetting(SETTING_KEYS.CONTRIBUTION_ROUNDS) || [];
    const removed = rounds.find(r => r.id === req.params.id);
    rounds = rounds.filter(r => r.id !== req.params.id);
    await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_ROUNDS, rounds, req.user.id);
    if (removed?.status === 'running') {
      await Settings.setSetting(SETTING_KEYS.CONTRIBUTION_TIMER, null, req.user.id);
    }
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'contribution_round_updated' });
    res.json({ success: true, message: 'Round deleted' });
  } catch (error) {
    console.error('Delete contribution round error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ============ JOIN APPLICATIONS API ============

// @route   GET /api/settings/data/join-applications
// @desc    Get all join applications
// @access  Private/Admin
router.get('/data/join-applications', adminAuth, async (req, res) => {
  try {
    const apps = await Settings.getSetting(SETTING_KEYS.JOIN_APPLICATIONS) || [];
    res.json({ success: true, data: apps.sort((a, b) => (b.time || 0) - (a.time || 0)) });
  } catch (error) {
    console.error('Get join applications error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/settings/data/join-applications
// @desc    Submit a join application
// @access  Public
router.post('/data/join-applications', async (req, res) => {
  try {
    const apps = await Settings.getSetting(SETTING_KEYS.JOIN_APPLICATIONS) || [];
    const normalizedEmail = String(req.body.email || '').toLowerCase();
    const idx = apps.findIndex(a => String(a.email || '').toLowerCase() === normalizedEmail);
    const item = {
      firstName: String(req.body.firstName || '').trim(),
      lastName: String(req.body.lastName || '').trim(),
      email: normalizedEmail,
      details: req.body.details || req.body || {},
      referralCode: req.body.referralCode || null,
      time: Date.now(),
      status: 'pending'
    };
    if (idx >= 0) {
      apps[idx] = { ...apps[idx], ...item };
    } else {
      apps.unshift(item);
    }
    await Settings.setSetting(SETTING_KEYS.JOIN_APPLICATIONS, apps, null);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'join_application_submitted' });
    res.json({ success: true, data: item });
  } catch (error) {
    console.error('Submit join application error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/settings/data/join-applications/:email
// @desc    Update join application status
// @access  Private/Admin
router.put('/data/join-applications/:email', adminAuth, async (req, res) => {
  try {
    const apps = await Settings.getSetting(SETTING_KEYS.JOIN_APPLICATIONS) || [];
    const idx = apps.findIndex(a => String(a.email || '').toLowerCase() === String(req.params.email || '').toLowerCase());
    if (idx === -1) return res.status(404).json({ success: false, message: 'Application not found' });
    apps[idx].status = req.body.status;
    await Settings.setSetting(SETTING_KEYS.JOIN_APPLICATIONS, apps, req.user.id);
    if (global.__wsBroadcast) global.__wsBroadcast({ type: 'join_application_updated' });
    res.json({ success: true, data: apps[idx] });
  } catch (error) {
    console.error('Update join application error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/settings/data/join-applications/check/:email
// @desc    Check if email has pending application
// @access  Public
router.get('/data/join-applications/check/:email', async (req, res) => {
  try {
    const apps = await Settings.getSetting(SETTING_KEYS.JOIN_APPLICATIONS) || [];
    const found = apps.find(a => String(a.email || '').toLowerCase() === String(req.params.email || '').toLowerCase());
    res.json({ success: true, data: { exists: !!found, application: found || null } });
  } catch (error) {
    console.error('Check join application error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ============ ACTIVITY LOG API ============

// @route   GET /api/settings/data/activity-log
// @desc    Get activity log
// @access  Private/Admin
router.get('/data/activity-log', adminAuth, async (req, res) => {
  try {
    const log = await Settings.getSetting(SETTING_KEYS.ACTIVITY_LOG) || [];
    res.json({ success: true, data: log.sort((a, b) => b.time - a.time) });
  } catch (error) {
    console.error('Get activity log error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/settings/data/activity-log
// @desc    Add activity log entry
// @access  Private
router.post('/data/activity-log', async (req, res) => {
  try {
    const log = await Settings.getSetting(SETTING_KEYS.ACTIVITY_LOG) || [];
    const entry = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      message: req.body.message,
      type: req.body.type,
      userEmail: req.body.userEmail,
      time: Date.now()
    };
    log.unshift(entry);
    // Keep only last 1000 entries
    if (log.length > 1000) log.length = 1000;
    await Settings.setSetting(SETTING_KEYS.ACTIVITY_LOG, log, null);
    res.json({ success: true, data: entry });
  } catch (error) {
    console.error('Add activity log error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/settings/data/activity-log
// @desc    Clear activity log
// @access  Private/Admin
router.delete('/data/activity-log', adminAuth, async (req, res) => {
  try {
    await Settings.setSetting(SETTING_KEYS.ACTIVITY_LOG, [], req.user.id);
    res.json({ success: true, message: 'Activity log cleared' });
  } catch (error) {
    console.error('Clear activity log error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;