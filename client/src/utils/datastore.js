// Server-backed datastore using API calls to MongoDB
// All data is persisted on the server, not in localStorage
import axios from 'axios';

// Helper to get auth token
function getAuthHeader() {
  const token = localStorage.getItem('token') || localStorage.getItem('adminToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Broadcast update event for UI refresh
function broadcastUpdate() {
  try {
    window.dispatchEvent(new Event('datastore:update'));
  } catch (_) {}
}

// In-memory cache for frequently accessed data (refreshed from server)
let cache = {
  wallets: null,
  contributionTimer: null,
  contributionRounds: null,
  joinApplications: null,
  activityLog: null
};

// ============ USERS (from API) ============
// Users are managed via /api/users endpoints, not localStorage

export function getUsersMap() {
  // This is now a placeholder - real data comes from API
  return {};
}

export function setUsersMap(map) {
  // No-op - users are managed on server
}

export async function getUsersList() {
  try {
    const res = await axios.get('/api/users', { headers: getAuthHeader() });
    return res.data?.data?.users || [];
  } catch (e) {
    console.error('Failed to get users list:', e);
    return [];
  }
}

export function addOrUpdateUser(user) {
  // Users are created via /api/auth/register
  // This is a no-op for compatibility
}

export function getUserByEmail(email) {
  // Use API instead
  return null;
}

// ============ USER META (from User model on server) ============

export function getUserMeta(email) {
  // User meta is stored in User model on server
  return { votesAllowed: 1, votesUsed: 0, points: 0 };
}

export function setUserMeta(email, updates) {
  // Use API to update user
}

export async function updateVotingRights(email, votesAllowed) {
  // This should be done via API
  await logActivity(`${email} voting rights updated to ${votesAllowed}`, 'voting_rights_updated', email);
}

export function castVote(email) {
  // Votes are cast via /api/votes/:id/submit
  return { ok: true, remaining: 0 };
}

export function addPoints(email, points, category) {
  // Points are managed on server via User model
}

export function getAllPoints() {
  // Points come from /api/users/leaderboard
  return [];
}

// ============ RECEIPTS (from Contribution model) ============

export async function getReceipts() {
  try {
    const res = await axios.get('/api/contributions', { headers: getAuthHeader() });
    const contributions = res.data?.data?.contributions || [];
    return contributions.map(c => ({
      id: c._id,
      userEmail: c.user?.email || '',
      amount: c.amount || 0,
      currency: c.currency || 'USD',
      url: c.proofUrl || '',
      notes: c.notes || '',
      verified: c.status === 'verified',
      status: c.status || 'pending',
      time: new Date(c.createdAt).getTime()
    }));
  } catch (e) {
    console.error('Failed to get receipts:', e);
    return [];
  }
}

export async function addReceipt({ userEmail, amount, currency, url, notes }) {
  try {
    const res = await axios.post('/api/contributions/upload', {
      amount,
      currency,
      proofUrl: url,
      notes
    }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data?.contribution;
  } catch (e) {
    console.error('Failed to add receipt:', e);
    return null;
  }
}

export async function updateReceipt(id, updates) {
  try {
    const res = await axios.put(`/api/contributions/${id}`, updates, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data?.contribution;
  } catch (e) {
    console.error('Failed to update receipt:', e);
    return null;
  }
}

// ============ ACTIVITY LOG (from Settings API) ============

export async function getActivityLog() {
  try {
    const res = await axios.get('/api/settings/data/activity-log', { headers: getAuthHeader() });
    return res.data?.data || [];
  } catch (e) {
    // Return empty array if not authorized or error
    return [];
  }
}

export async function logActivity(message, type, userEmail) {
  try {
    await axios.post('/api/settings/data/activity-log', { message, type, userEmail });
    broadcastUpdate();
  } catch (e) {
    // Silently fail - activity logging is not critical
  }
}

export async function clearActivityLog() {
  try {
    await axios.delete('/api/settings/data/activity-log', { headers: getAuthHeader() });
    broadcastUpdate();
  } catch (e) {
    console.error('Failed to clear activity log:', e);
  }
}

export function clearAllDatastore() {
  // Clear only auth tokens, data is on server
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('adminToken');
    localStorage.removeItem('user');
  } catch (_) {}
  cache = {
    wallets: null,
    contributionTimer: null,
    contributionRounds: null,
    joinApplications: null,
    activityLog: null
  };
}

// ============ JOIN APPLICATIONS (from Settings API) ============

export async function getJoinApplications() {
  try {
    const res = await axios.get('/api/settings/data/join-applications', { headers: getAuthHeader() });
    return res.data?.data || [];
  } catch (e) {
    return [];
  }
}

export async function addJoinApplication(app) {
  try {
    const res = await axios.post('/api/settings/data/join-applications', app);
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to add join application:', e);
    return null;
  }
}

export async function updateJoinApplicationStatus(email, status) {
  try {
    const res = await axios.put(`/api/settings/data/join-applications/${encodeURIComponent(email)}`, { status }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to update join application:', e);
    return null;
  }
}

export async function hasJoinApplication({ firstName, lastName, email }) {
  try {
    const res = await axios.get(`/api/settings/data/join-applications/check/${encodeURIComponent(email)}`);
    return res.data?.data?.exists || false;
  } catch (e) {
    return false;
  }
}

export async function findJoinApplicationByEmail(email) {
  try {
    const res = await axios.get(`/api/settings/data/join-applications/check/${encodeURIComponent(email)}`);
    return res.data?.data?.application || null;
  } catch (e) {
    return null;
  }
}

// Join wizard state (temporary, can stay in sessionStorage)
export function getJoinWizard() {
  try {
    const raw = sessionStorage.getItem('joinWizard');
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export function setJoinWizard(updates) {
  try {
    const current = getJoinWizard();
    const merged = { ...current, ...updates };
    sessionStorage.setItem('joinWizard', JSON.stringify(merged));
    return merged;
  } catch (e) {
    return updates;
  }
}

export function clearJoinWizard() {
  try {
    sessionStorage.removeItem('joinWizard');
  } catch (_) {}
}

// ============ DASHBOARD STATS (from API) ============

export async function getDashboardStats() {
  try {
    const res = await axios.get('/api/users/stats', { headers: getAuthHeader() });
    return res.data?.data || {
      totalUsers: 0,
      activeVotes: 0,
      totalPoints: 0,
      totalVotesSubmitted: 0,
      pendingContributions: 0
    };
  } catch (e) {
    return {
      totalUsers: 0,
      activeVotes: 0,
      totalPoints: 0,
      totalVotesSubmitted: 0,
      pendingContributions: 0
    };
  }
}

// ============ WALLETS (from Settings API) ============

export async function getWallets() {
  try {
    const res = await axios.get('/api/settings/data/wallets');
    cache.wallets = res.data?.data || [];
    return cache.wallets;
  } catch (e) {
    return cache.wallets || [];
  }
}

export async function setWallets(list) {
  // Individual wallet operations should use add/update/delete
  cache.wallets = list;
}

export async function addWallet(wallet) {
  try {
    const res = await axios.post('/api/settings/data/wallets', wallet, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to add wallet:', e);
    return null;
  }
}

export async function updateWallet(id, updates) {
  try {
    const res = await axios.put(`/api/settings/data/wallets/${id}`, updates, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to update wallet:', e);
    return null;
  }
}

export async function deleteWallet(id) {
  try {
    await axios.delete(`/api/settings/data/wallets/${id}`, { headers: getAuthHeader() });
    broadcastUpdate();
  } catch (e) {
    console.error('Failed to delete wallet:', e);
  }
}

export async function getActiveWallets() {
  const wallets = await getWallets();
  return wallets.filter((w) => w.isActive);
}

// ============ CONTRIBUTION TIMER (from Settings API) ============

export async function getContributionTimer() {
  try {
    const res = await axios.get('/api/settings/data/contribution-timer');
    cache.contributionTimer = res.data?.data;
    return cache.contributionTimer;
  } catch (e) {
    return cache.contributionTimer || null;
  }
}

export async function setContributionTimer({ name, description, startTime, endTime }) {
  try {
    const res = await axios.put('/api/settings/data/contribution-timer', { name, description, startTime, endTime }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to set contribution timer:', e);
    return null;
  }
}

export async function clearContributionTimer() {
  try {
    await axios.delete('/api/settings/data/contribution-timer', { headers: getAuthHeader() });
    broadcastUpdate();
  } catch (e) {
    console.error('Failed to clear contribution timer:', e);
  }
}

// ============ CONTRIBUTION ROUNDS (from Settings API) ============

export async function getContributionRounds() {
  try {
    const res = await axios.get('/api/settings/data/contribution-rounds');
    cache.contributionRounds = res.data?.data || [];
    return cache.contributionRounds;
  } catch (e) {
    return cache.contributionRounds || [];
  }
}

export async function setContributionRounds(list) {
  cache.contributionRounds = list;
}

export async function addContributionRound({ name, description, durationMs }) {
  try {
    const res = await axios.post('/api/settings/data/contribution-rounds', { name, description, durationMs }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to add contribution round:', e);
    return null;
  }
}

export async function pauseContributionRound(id) {
  try {
    const res = await axios.put(`/api/settings/data/contribution-rounds/${id}`, { action: 'pause' }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to pause contribution round:', e);
    return null;
  }
}

export async function resumeContributionRound(id) {
  try {
    const res = await axios.put(`/api/settings/data/contribution-rounds/${id}`, { action: 'resume' }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to resume contribution round:', e);
    return null;
  }
}

export async function stopContributionRound(id) {
  try {
    const res = await axios.put(`/api/settings/data/contribution-rounds/${id}`, { action: 'stop' }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to stop contribution round:', e);
    return null;
  }
}

export async function deleteContributionRound(id) {
  try {
    await axios.delete(`/api/settings/data/contribution-rounds/${id}`, { headers: getAuthHeader() });
    broadcastUpdate();
  } catch (e) {
    console.error('Failed to delete contribution round:', e);
  }
}

export async function updateContributionRound(id, updates) {
  try {
    const res = await axios.put(`/api/settings/data/contribution-rounds/${id}`, updates, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data;
  } catch (e) {
    console.error('Failed to update contribution round:', e);
    return null;
  }
}

// ============ VOTING (from Vote model via API) ============

export async function getVotes() {
  try {
    const res = await axios.get('/api/votes', { headers: getAuthHeader() });
    return res.data?.data?.votes || [];
  } catch (e) {
    return [];
  }
}

export async function setVotes(list) {
  // Individual vote operations should use API
}

export async function addVote({ title, description, options, pointsReward, maxVotesPerUser, durationHours }) {
  try {
    const res = await axios.post('/api/votes', {
      title,
      description,
      options: (options || []).map(text => ({ text: String(text).trim() })),
      pointsReward: Number(pointsReward) || 0,
      maxVotesPerUser: Number(maxVotesPerUser) || 1,
      durationHours: Number(durationHours) || 0
    }, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data?.vote;
  } catch (e) {
    console.error('Failed to add vote:', e);
    return null;
  }
}

export async function updateVote(id, updates) {
  try {
    const res = await axios.put(`/api/votes/${id}`, updates, { headers: getAuthHeader() });
    broadcastUpdate();
    return res.data?.data?.vote;
  } catch (e) {
    console.error('Failed to update vote:', e);
    return null;
  }
}

export async function deleteVote(id) {
  try {
    await axios.delete(`/api/votes/${id}`, { headers: getAuthHeader() });
    broadcastUpdate();
  } catch (e) {
    console.error('Failed to delete vote:', e);
  }
}

export async function getActiveVote() {
  try {
    const res = await axios.get('/api/votes', { params: { status: 'active', limit: 1 }, headers: getAuthHeader() });
    const votes = res.data?.data?.votes || [];
    return votes[0] || null;
  } catch (e) {
    return null;
  }
}

export async function getActiveVotes() {
  try {
    const res = await axios.get('/api/votes', { params: { status: 'active' }, headers: getAuthHeader() });
    return res.data?.data?.votes || [];
  } catch (e) {
    return [];
  }
}

export async function startVote(id, durationHours) {
  return updateVote(id, { status: 'active', durationHours });
}

export async function pauseVote(id) {
  return updateVote(id, { status: 'paused' });
}

export async function resumeVote(id, durationHours) {
  return updateVote(id, { status: 'active', durationHours });
}

export async function completeVote(id) {
  return updateVote(id, { status: 'completed' });
}

export async function submitVoteOption({ voteId, userEmail, optionId }) {
  try {
    const res = await axios.post(`/api/votes/${voteId}/submit`, { optionId }, { headers: getAuthHeader() });
    broadcastUpdate();
    return { ok: true, vote: res.data?.data?.vote };
  } catch (e) {
    return { ok: false, error: e.response?.data?.message || 'Failed to submit vote' };
  }
}

// ============ SYNC HELPERS ============

// Synchronous versions that return cached data (for backward compatibility)
export function getWalletsSync() {
  return cache.wallets || [];
}

export function getContributionTimerSync() {
  return cache.contributionTimer || null;
}

export function getContributionRoundsSync() {
  return cache.contributionRounds || [];
}

// Initialize cache from server
export async function initializeCache() {
  try {
    await Promise.all([
      getWallets(),
      getContributionTimer(),
      getContributionRounds()
    ]);
  } catch (e) {
    console.error('Failed to initialize cache:', e);
  }
}