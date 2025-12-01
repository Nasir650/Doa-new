const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { auth, adminAuth } = require('../middleware/auth');
const Vote = require('../models/Vote');
const User = require('../models/User');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ status: 'OK', route: 'votes' });
});

router.get('/', adminAuth, [
  query('status').optional().isIn(['draft', 'active', 'paused', 'completed']),
  query('limit').optional().isInt({ min: 1, max: 200 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }
    const { status, limit = 100 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    const votes = await Vote.find(filter).sort({ createdAt: -1 }).limit(parseInt(limit));
    res.json({ success: true, data: { votes } });
  } catch (error) {
    console.error('Get votes error:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching votes' });
  }
});

router.post('/', adminAuth, [
  body('title').isString().trim().notEmpty(),
  body('description').optional().isString(),
  body('options').isArray({ min: 2 }),
  body('pointsReward').optional().isNumeric(),
  body('maxVotesPerUser').optional().isInt({ min: 1 }),
  body('durationHours').optional().isNumeric()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }
    const { title, description = '', options = [], pointsReward = 0, maxVotesPerUser = 1, durationHours } = req.body;
    const mappedOptions = options.map((text, idx) => ({ id: idx + 1, text: String(text).trim(), votes: 0 }));
    const vote = new Vote({ title, description, options: mappedOptions, pointsReward: Number(pointsReward) || 0, maxVotesPerUser: Number(maxVotesPerUser) || 1, status: 'draft', createdBy: req.user.id });
    await vote.save();
    if (durationHours) {
      await vote.start(durationHours);
    }
    res.status(201).json({ success: true, message: 'Vote created', data: { vote } });
  } catch (error) {
    console.error('Create vote error:', error);
    res.status(500).json({ success: false, message: 'Server error while creating vote' });
  }
});

router.put('/:id/start', adminAuth, [
  body('durationHours').optional().isNumeric()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }
    const { id } = req.params;
    const { durationHours = 24 } = req.body;
    const vote = await Vote.findById(id);
    if (!vote) return res.status(404).json({ success: false, message: 'Vote not found' });
    await vote.start(durationHours);
    res.json({ success: true, message: 'Vote started', data: { vote } });
  } catch (error) {
    console.error('Start vote error:', error);
    res.status(500).json({ success: false, message: 'Server error while starting vote' });
  }
});

router.put('/:id/pause', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const vote = await Vote.findById(id);
    if (!vote) return res.status(404).json({ success: false, message: 'Vote not found' });
    await vote.pause();
    res.json({ success: true, message: 'Vote paused', data: { vote } });
  } catch (error) {
    console.error('Pause vote error:', error);
    res.status(500).json({ success: false, message: 'Server error while pausing vote' });
  }
});

router.put('/:id/resume', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const vote = await Vote.findById(id);
    if (!vote) return res.status(404).json({ success: false, message: 'Vote not found' });
    await vote.resume();
    res.json({ success: true, message: 'Vote resumed', data: { vote } });
  } catch (error) {
    console.error('Resume vote error:', error);
    res.status(500).json({ success: false, message: 'Server error while resuming vote' });
  }
});

router.put('/:id/complete', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const vote = await Vote.findById(id);
    if (!vote) return res.status(404).json({ success: false, message: 'Vote not found' });
    await vote.complete();
    res.json({ success: true, message: 'Vote completed', data: { vote } });
  } catch (error) {
    console.error('Complete vote error:', error);
    res.status(500).json({ success: false, message: 'Server error while completing vote' });
  }
});

router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const vote = await Vote.findById(id);
    if (!vote) return res.status(404).json({ success: false, message: 'Vote not found' });
    await Vote.findByIdAndDelete(id);
    res.json({ success: true, message: 'Vote deleted', data: { id } });
  } catch (error) {
    console.error('Delete vote error:', error);
    res.status(500).json({ success: false, message: 'Server error while deleting vote' });
  }
});

router.post('/:id/submit', auth, [
  body('optionId').isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
    }
  const { id } = req.params;
  const { optionId } = req.body;
  const vote = await Vote.findById(id);
  if (!vote) return res.status(404).json({ success: false, message: 'Vote not found' });
    const voter = await User.findById(req.user.id);
    if (!voter || !voter.isActive) {
      return res.status(403).json({ success: false, message: 'User is disabled and cannot vote' });
    }
    const usedVotes = voter.stats?.totalVotes || 0;
    const allowedVotes = voter.votingRights || 0;
    if (allowedVotes <= usedVotes) {
      return res.status(403).json({ success: false, message: 'No remaining voting rights' });
    }
  await vote.submitVote(req.user.id, optionId);
    const reward = Math.max(0, Number(vote.pointsReward) || 0);
    if (reward > 0) {
      await voter.addCategoryPoints(reward, 'voting');
    } else {
      voter.stats.totalVotes = (voter.stats.totalVotes || 0) + 1;
      await voter.save();
    }
    try { global.__broadcastUsersUpdate({ type: 'user_vote_submitted', id: voter._id }); } catch (_) {}
  res.json({ success: true, message: 'Vote submitted', data: { vote } });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message || 'Failed to submit vote' });
  }
});

module.exports = router;