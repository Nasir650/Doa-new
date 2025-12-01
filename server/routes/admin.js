const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const { getTransporter } = require('../services/emailService');
const Settings = require('../models/Settings');
const User = require('../models/User');
const Contribution = require('../models/Contribution');
const Vote = require('../models/Vote');
const Coin = require('../models/Coin');
const { adminAuth } = require('../middleware/auth');

const mkTransporter = async () => getTransporter();

router.get('/health', (req, res) => {
  res.json({ status: 'OK', route: 'admin' });
});

router.post('/login', [
  body('username').isString().trim().notEmpty(),
  body('password').isString().notEmpty(),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }
  const { username, password } = req.body;
  const envUsername = process.env.ADMIN_USERNAME;
  const envPassword = process.env.ADMIN_PASSWORD;
  const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_FROM || process.env.EMAIL_USERNAME || 'admin@local';
  if (!envUsername || !envPassword) {
    return res.status(500).json({ success: false, message: 'Admin credentials are not configured' });
  }
  const usernameInput = String(username || '').trim().toLowerCase();
  const envUserNorm = String(envUsername || '').trim().toLowerCase();
  const allowedIdentifiers = [envUserNorm];
  const usernameMatchesEnv = allowedIdentifiers.includes(usernameInput);
  const passwordMatchesEnv = String(password || '').trim() === String(envPassword || '').trim();
  if (!usernameMatchesEnv || !passwordMatchesEnv) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
  let admin = await User.findOne({ email: adminEmail }).select('+password');
  if (!admin) {
    admin = new User({ firstName: 'Admin', lastName: 'User', email: adminEmail, password: envPassword, role: 'admin', isActive: true });
    await admin.save();
  }
  if (admin.role !== 'admin') {
    admin.role = 'admin';
    await admin.save();
  }
  const synced = await bcrypt.compare(envPassword, admin.password);
  if (!synced) {
    admin.password = envPassword;
    await admin.save();
  }
  if (!admin.isActive) {
    admin.isActive = true;
    await admin.save();
  }
  const payload = { user: { id: admin._id, email: admin.email, role: 'admin' } };
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });
  res.json({ success: true, message: 'Login successful', data: { token, admin: { username: envUsername, role: 'super_admin' } } });
});

router.post('/request-password-otp', adminAuth, async (req, res) => {
  const code = (Math.floor(100000 + Math.random() * 900000)).toString();
  const hash = await bcrypt.hash(code, 12);
  const expiresAt = Date.now() + 10 * 60 * 1000;
  await Settings.setSetting('ADMIN_PASSWORD_OTP', { hash, expiresAt }, req.user.id, 'Admin password OTP');
  try {
    const t = await mkTransporter();
    const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USERNAME;
    const toAddr = process.env.ADMIN_EMAIL || process.env.EMAIL_FROM || process.env.EMAIL_USERNAME;
    const info = await t.sendMail({ from: `Victim DAO <${fromAddr}>`, to: toAddr, subject: 'Admin Password OTP', text: `OTP: ${code}`, replyTo: fromAddr, envelope: { from: fromAddr, to: toAddr }, headers: { 'X-Mailer': 'VictimDAO System' } });
    const ok = Array.isArray(info.accepted) && info.accepted.length > 0;
    if (!ok) {
      return res.status(500).json({ success: false, message: 'Failed to send OTP', error: { response: info.response, rejected: info.rejected } });
    }
    res.json({ success: true, message: 'OTP sent', accepted: info.accepted, response: info.response });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to send OTP', error: { message: e.message, code: e.code, response: e.response, command: e.command } });
  }
});

router.post('/change-password', adminAuth, [
  body('otp').isString().trim().notEmpty(),
  body('newPassword').isString().isLength({ min: 8 })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }
  const { otp, newPassword } = req.body;
  const rec = await Settings.getSetting('ADMIN_PASSWORD_OTP');
  if (!rec || !rec.hash || !rec.expiresAt) {
    return res.status(400).json({ success: false, message: 'OTP not requested' });
  }
  if (Date.now() > rec.expiresAt) {
    return res.status(400).json({ success: false, message: 'OTP expired' });
  }
  const valid = await bcrypt.compare(otp, rec.hash);
  if (!valid) {
    return res.status(400).json({ success: false, message: 'Invalid OTP' });
  }
  const fs = require('fs');
  const path = require('path');
  const envPath = path.join(__dirname, '..', '.env');
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    const lines = raw.split(/\r?\n/).map(l => {
      if (l.startsWith('ADMIN_PASSWORD=')) return 'ADMIN_PASSWORD=' + newPassword;
      return l;
    });
    fs.writeFileSync(envPath, lines.join('\n'));
  } catch {}
  const email = process.env.ADMIN_EMAIL;
  let admin = await User.findOne({ email }).select('+password');
  if (!admin) {
    admin = new User({ firstName: 'Admin', lastName: 'User', email, password: newPassword, role: 'admin', isActive: true });
    await admin.save();
  } else {
    admin.password = newPassword;
    await admin.save();
  }
  await Settings.setSetting('ADMIN_PASSWORD_OTP', { hash: '', expiresAt: 0 }, req.user.id, 'Admin password OTP cleared');
  res.json({ success: true, message: 'Password updated' });
});

router.post('/users/request-password-otp', adminAuth, [
  body('email').isEmail()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }
  const { email } = req.body;
  const code = (Math.floor(100000 + Math.random() * 900000)).toString();
  const hash = await bcrypt.hash(code, 12);
  const expiresAt = Date.now() + 10 * 60 * 1000;
  await Settings.setSetting(`USER_PASSWORD_OTP:${email}`, { hash, expiresAt }, req.user.id, 'User password OTP');
  try {
    const t = await mkTransporter();
    const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USERNAME;
    const info = await t.sendMail({ from: `Victim DAO <${fromAddr}>`, to: email, subject: 'Password OTP', text: `OTP: ${code}`, replyTo: fromAddr, envelope: { from: fromAddr, to: email }, headers: { 'X-Mailer': 'VictimDAO System' } });
    const ok = Array.isArray(info.accepted) && info.accepted.length > 0;
    if (!ok) {
      return res.status(500).json({ success: false, message: 'Failed to send OTP', error: { response: info.response, rejected: info.rejected } });
    }
    res.json({ success: true, message: 'OTP sent', accepted: info.accepted, response: info.response });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to send OTP', error: { message: e.message, code: e.code, response: e.response, command: e.command } });
  }
});

router.post('/users/change-password', adminAuth, [
  body('email').isEmail(),
  body('otp').isString().trim().notEmpty(),
  body('newPassword').isString().isLength({ min: 8 })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }
  const { email, otp, newPassword } = req.body;
  const rec = await Settings.getSetting(`USER_PASSWORD_OTP:${email}`);
  if (!rec || !rec.hash || !rec.expiresAt) {
    return res.status(400).json({ success: false, message: 'OTP not requested' });
  }
  if (Date.now() > rec.expiresAt) {
    return res.status(400).json({ success: false, message: 'OTP expired' });
  }
  const valid = await bcrypt.compare(otp, rec.hash);
  if (!valid) {
    return res.status(400).json({ success: false, message: 'Invalid OTP' });
  }
  let user = await User.findOne({ email }).select('+password');
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  user.password = newPassword;
  await user.save();
  await Settings.setSetting(`USER_PASSWORD_OTP:${email}`, { hash: '', expiresAt: 0 }, req.user.id, 'User password OTP cleared');
  res.json({ success: true, message: 'User password updated' });
});

router.delete('/purge/users', adminAuth, async (req, res) => {
  try {
    const includeAdmin = String(req.query.includeAdmin || '').toLowerCase() === 'true';
    const userFilter = includeAdmin ? {} : { _id: { $ne: req.user.id } };

    const usersResult = await User.deleteMany(userFilter);
    const contributionsResult = await Contribution.deleteMany({});

    const votes = await Vote.find({});
    let votesReset = 0;
    for (const v of votes) {
      v.submissions = new Map();
      v.totalVotes = 0;
      if (Array.isArray(v.options)) {
        v.options = v.options.map(o => ({ id: o.id, text: o.text, votes: 0 }));
      }
      await v.save();
      votesReset += 1;
    }

    const coinsResult = await Coin.updateMany({}, {
      $set: {
        'stats.totalContributions': 0,
        'stats.totalAmount': 0,
        'stats.totalPointsAwarded': 0,
        'stats.uniqueContributors': 0,
        'stats.averageContribution': 0,
        'stats.lastContributionAt': null
      }
    });

    res.json({
      success: true,
      message: 'All users and related data purged',
      data: {
        usersDeleted: usersResult.deletedCount || 0,
        contributionsDeleted: contributionsResult.deletedCount || 0,
        votesReset,
        coinsUpdated: coinsResult.modifiedCount || coinsResult.nModified || 0
      }
    });
  } catch (error) {
    console.error('Purge users error:', error);
    res.status(500).json({ success: false, message: 'Server error during purge' });
  }
});

module.exports = router;