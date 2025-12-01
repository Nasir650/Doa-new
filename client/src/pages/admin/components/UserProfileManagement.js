import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { getUsersList as dsGetUsersList, getUserMeta as dsGetUserMeta } from '../../../utils/datastore';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  User,
  Search,
  Filter,
  Eye,
  Edit,
  Ban,
  CheckCircle,
  XCircle,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Award,
  TrendingUp,
  Activity,
  DollarSign,
  Vote,
  Gift,
  Settings,
  Shield,
  AlertTriangle,
  Clock,
  Download,
  RefreshCw,
  MoreVertical,
  UserCheck,
  UserX
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useAdminAuth } from '../../../contexts/AdminAuthContext';

const UserProfileManagement = () => {
  const { isAuthenticated } = useAdminAuth();
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showUserModal, setShowUserModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [activeRoundsCount, setActiveRoundsCount] = useState(0);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editDraft, setEditDraft] = useState({ fullName: '', email: '', role: 'user', status: 'active', votingRights: 1 });
  const [overrideDraft, setOverrideDraft] = useState({
    points: '',
    stats_votingPoints: '',
    stats_contributionPoints: '',
    stats_referralPoints: '',
    stats_totalVotes: '',
    stats_totalContributions: '',
    stats_contributionAmount: '',
    votingRights: ''
  });

  const filterUsers = useCallback(() => {
    let filtered = users;
    if (searchTerm) {
      filtered = filtered.filter(user =>
        user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(user => user.status === statusFilter);
    }
    if (roleFilter !== 'all') {
      filtered = filtered.filter(user => user.role === roleFilter);
    }
    setFilteredUsers(filtered);
  }, [users, searchTerm, statusFilter, roleFilter]);

  useEffect(() => {
    loadUsers();
    const onUpdate = () => loadUsers();
    window.addEventListener('datastore:update', onUpdate);
    return () => {
      window.removeEventListener('datastore:update', onUpdate);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const raw = localStorage.getItem('adminToken');
    if (!raw || String(raw).startsWith('placeholder-token-')) return;
    let es;
    try {
      es = new EventSource(`/api/users/stream?token=${encodeURIComponent(raw)}`);
      es.onmessage = () => {
        loadUsers();
      };
    } catch (_) {}
    return () => { try { es && es.close(); } catch (_) {} };
  }, [isAuthenticated]);

  useEffect(() => {
    if (selectedUser) {
      setEditDraft({
        fullName: selectedUser.fullName || '',
        email: selectedUser.email || '',
        role: selectedUser.role || 'user',
        status: selectedUser.status || 'active',
        votingRights: selectedUser.votingRights?.maxVotes || 1
      });
    }
  }, [selectedUser]);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const token = localStorage.getItem('adminToken');
        const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
        const res = await axios.get(`/api/users/${selectedUser.id}`, { headers, params: { original: true } });
        const u = res.data?.data?.user;
        if (u) {
          const merged = {
            ...selectedUser,
            email: u.email || selectedUser.email,
            role: u.role || selectedUser.role,
            status: u.isActive ? 'active' : 'suspended',
            points: {
              ...selectedUser.points,
              total: u.points || selectedUser.points?.total || 0,
              voting: u.stats?.votingPoints || selectedUser.points?.voting || 0,
              contributions: u.stats?.contributionPoints || selectedUser.points?.contributions || 0,
            },
            contributions: {
              ...selectedUser.contributions,
              total: u.stats?.totalContributions || selectedUser.contributions?.total || 0,
              totalValue: u.stats?.contributionAmount || selectedUser.contributions?.totalValue || 0,
              usdValue: u.stats?.contributionAmount || selectedUser.contributions?.usdValue || 0,
            },
            activity: {
              ...selectedUser.activity,
              votesParticipated: u.stats?.totalVotes || selectedUser.activity?.votesParticipated || 0,
              contributionsMade: u.stats?.totalContributions || selectedUser.activity?.contributionsMade || 0,
            },
            votingRights: {
              enabled: (u.votingRights || 0) > 0,
              maxVotes: u.votingRights || 0,
              votesUsed: selectedUser.votingRights?.votesUsed || 0,
              lastVoteAt: selectedUser.votingRights?.lastVoteAt || null,
            },
          };
          setSelectedUser(merged);
        }
      } catch (_) {}
    };
    if (showUserModal && selectedUser?.id) {
      fetchDetails();
    }
  }, [showUserModal, selectedUser?.id]);

  useEffect(() => {
    const loadActiveRounds = async () => {
      try {
        const token = localStorage.getItem('adminToken');
        const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
        const res = await axios.get('/api/votes', { params: { status: 'active', limit: 200 }, headers });
        const votes = res.data?.data?.votes || [];
        setActiveRoundsCount(votes.length || 0);
      } catch (_) {
        setActiveRoundsCount(0);
      }
    };
    if (showUserModal) loadActiveRounds();
  }, [showUserModal]);

  useEffect(() => {
    let ws;
    try {
      const url = window.location.origin.replace('http', 'ws').replace(/\/$/, '') + '/ws';
      ws = new WebSocket(url);
      ws.onmessage = (ev) => {
        try {
          const payload = JSON.parse(ev.data);
          if (payload && /user_(vote|contribution|referral|status|voting|points)_/i.test(payload.type)) {
            loadUsers();
          }
        } catch {}
      };
    } catch (_) {}
    return () => { try { ws && ws.close(); } catch(_){} };
  }, []);

  useEffect(() => {
    filterUsers();
  }, [users, searchTerm, statusFilter, roleFilter, filterUsers]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('adminToken');
      if (!token || String(token).startsWith('placeholder-token-')) {
        setUsers([]);
        toast.error('Admin login required to view real users');
        return;
      }
      const res = await axios.get('/api/users', { params: { limit: 100 }, headers: { Authorization: `Bearer ${token}` } });
      const apiUsers = res.data?.data?.users || [];
      if (apiUsers.length > 0) {
        const mapped = apiUsers.map((u) => ({
          id: u._id,
          username: (u.email || '').split('@')[0],
          email: u.email,
          fullName: u.fullName || `${u.firstName} ${u.lastName || ''}`.trim(),
          phone: '',
          dateOfBirth: new Date(u.createdAt).toISOString(),
          address: '',
          joinedAt: u.createdAt,
          lastActive: u.lastLogin || u.updatedAt || u.createdAt,
          status: u.isActive ? 'active' : 'suspended',
          role: u.role || 'user',
          isVerified: true,
          votingRights: {
            enabled: (u.votingRights || 0) > 0,
            maxVotes: u.votingRights || 0,
            votesUsed: 0,
            lastVoteAt: null
          },
          points: {
            total: u.points || 0,
            earned: u.points || 0,
            spent: 0,
            rank: u.rank || 0,
            voting: (u.stats && u.stats.votingPoints) || 0,
            contributions: (u.stats && u.stats.contributionPoints) || 0,
            referral: (u.stats && u.stats.referralPoints) || 0
          },
          contributions: {
            total: u.stats?.totalContributions || 0,
            totalValue: u.stats?.contributionAmount || 0,
            currency: 'USD',
            usdValue: u.stats?.contributionAmount || 0,
            lastContribution: null
          },
          activity: {
            loginCount: 0,
            votesParticipated: u.stats?.totalVotes || 0,
            contributionsMade: u.stats?.totalContributions || 0,
            referralsCount: 0
          },
          security: {
            twoFactorEnabled: false,
            lastPasswordChange: u.updatedAt || u.createdAt,
            suspiciousActivity: false,
            loginAttempts: 0
          },
          notes: ''
        }));
        setUsers(mapped);
      } else {
        setUsers([]);
      }
    } catch (err) {
      setUsers([]);
      const msg = err?.response?.data?.message || 'Failed to load users';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };


  const handleStatusUpdate = async (userId, newStatus) => {
    try {
      const token = localStorage.getItem('adminToken');
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
      await axios.put(`/api/users/${userId}/status`, { isActive: newStatus === 'active' }, { headers });
      setUsers(users.map(user => 
        user.id === userId 
          ? { ...user, status: newStatus }
          : user
      ))
      const u = users.find(u => u.id === userId);
      if (u && selectedUser && selectedUser.id === userId) setSelectedUser({ ...selectedUser, status: newStatus });
      toast.success(`User ${newStatus === 'active' ? 'activated' : 'suspended'} successfully`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleVotingRightsUpdate = async (userId, enabled, maxVotes = 1) => {
    try {
      const token = localStorage.getItem('adminToken');
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
      const rights = enabled ? maxVotes : 0;
      await axios.put(`/api/users/${userId}/voting-rights`, { votingRights: rights }, { headers });
      setUsers(users.map(user => 
        user.id === userId 
          ? { 
              ...user, 
              votingRights: { 
                ...user.votingRights, 
                enabled, 
                maxVotes: rights 
              } 
            }
          : user
      ))
      if (selectedUser && selectedUser.id === userId) setSelectedUser({ ...selectedUser, votingRights: { ...selectedUser.votingRights, enabled, maxVotes: rights } });
      toast.success(`Voting rights ${enabled ? 'enabled' : 'disabled'} for user`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update voting rights');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'suspended': return 'bg-red-100 text-red-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'vip': return 'bg-purple-100 text-purple-800';
      case 'moderator': return 'bg-blue-100 text-blue-800';
      case 'user': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const exportUsers = () => {
    const csvContent = [
      ['ID', 'Username', 'Full Name', 'Email', 'Status', 'Role', 'Points', 'Contributions', 'Last Active'],
      ...filteredUsers.map(user => [
        user.id,
        user.username,
        user.fullName,
        user.email,
        user.status,
        user.role,
        user.points.total,
        user.contributions.total,
        new Date(user.lastActive).toLocaleDateString()
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Users exported successfully');
  };

  const beginEditProfile = () => {
    setIsEditingProfile(true);
  };

  const cancelEditProfile = () => {
    if (selectedUser) {
      setEditDraft({
        fullName: selectedUser.fullName || '',
        email: selectedUser.email || '',
        role: selectedUser.role || 'user',
        status: selectedUser.status || 'active',
        votingRights: selectedUser.votingRights?.maxVotes || 1
      });
    }
    setIsEditingProfile(false);
  };

  const applyEditProfile = async () => {
    if (!selectedUser) return;
    try {
      const token = localStorage.getItem('adminToken');
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;

      const nameParts = (editDraft.fullName || '').trim().split(/\s+/);
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ');

      const payload = { firstName, lastName, email: editDraft.email, role: editDraft.role };
      await axios.put(`/api/users/${selectedUser.id}`, payload, { headers });

      const statusPayload = { isActive: editDraft.status === 'active' };
      await axios.put(`/api/users/${selectedUser.id}/status`, statusPayload, { headers });

      const votingPayload = { votingRights: parseInt(editDraft.votingRights, 10) || 0 };
      await axios.put(`/api/users/${selectedUser.id}/voting-rights`, votingPayload, { headers });

      await loadUsers();
      const updated = users.find(u => u.id === selectedUser.id);
      if (updated) setSelectedUser(updated);
      setIsEditingProfile(false);
      toast.success('User data updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user');
    }
  };

  const saveOverrides = async () => {
    if (!selectedUser) return;
    try {
      const token = localStorage.getItem('adminToken');
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
      const payload = {};
      if (overrideDraft.points !== '') payload.points = Number(overrideDraft.points);
      if (overrideDraft.votingRights !== '') payload.votingRights = Number(overrideDraft.votingRights);
      const stats = {};
      if (overrideDraft.stats_votingPoints !== '') stats.votingPoints = Number(overrideDraft.stats_votingPoints);
      if (overrideDraft.stats_contributionPoints !== '') stats.contributionPoints = Number(overrideDraft.stats_contributionPoints);
      if (overrideDraft.stats_referralPoints !== '') stats.referralPoints = Number(overrideDraft.stats_referralPoints);
      if (overrideDraft.stats_totalVotes !== '') stats.totalVotes = Number(overrideDraft.stats_totalVotes);
      if (overrideDraft.stats_totalContributions !== '') stats.totalContributions = Number(overrideDraft.stats_totalContributions);
      if (overrideDraft.stats_contributionAmount !== '') stats.contributionAmount = Number(overrideDraft.stats_contributionAmount);
      if (Object.keys(stats).length) payload.stats = stats;
      await axios.put(`/api/users/${selectedUser.id}/overrides`, payload, { headers });
      toast.success('Overrides applied');
      await loadUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save overrides');
    }
  };

  const renderUserDetails = () => {
    if (!selectedUser) return null;

    switch (activeTab) {
      case 'profile':
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-900">Profile</h4>
              <div className="flex gap-2">
                <button onClick={applyEditProfile} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">Save</button>
                <button onClick={cancelEditProfile} className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">Cancel</button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h5 className="font-medium text-gray-700 mb-3">Personal Information</h5>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Full Name (Original):</span><span className="font-medium">{selectedUser.fullName}</span></div>
                    <input value={editDraft.fullName} onChange={e => setEditDraft({ ...editDraft, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="Full Name" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Email (Original):</span><span className="font-medium">{selectedUser.email}</span></div>
                    <input value={editDraft.email} onChange={e => setEditDraft({ ...editDraft, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="Email" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Username (Original):</span><span className="font-medium">@{selectedUser.username}</span></div>
                    <input disabled value={selectedUser.username} className="w-full px-3 py-2 border rounded-lg bg-gray-100 text-gray-500" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Phone (Original):</span><span className="font-medium">{selectedUser.phone}</span></div>
                    <input disabled value={selectedUser.phone || ''} className="w-full px-3 py-2 border rounded-lg bg-gray-100 text-gray-500" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Date of Birth (Original):</span><span className="font-medium">{new Date(selectedUser.dateOfBirth).toLocaleDateString()}</span></div>
                    <input disabled value={new Date(selectedUser.dateOfBirth).toLocaleDateString()} className="w-full px-3 py-2 border rounded-lg bg-gray-100 text-gray-500" />
                  </div>
                </div>
              </div>

              <div>
                <h5 className="font-medium text-gray-700 mb-3">Account Information</h5>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Status (Original):</span><span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(selectedUser.status)}`}>{selectedUser.status.charAt(0).toUpperCase() + selectedUser.status.slice(1)}</span></div>
                    <select value={editDraft.status} onChange={e => setEditDraft({ ...editDraft, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Role (Original):</span><span className={`px-2 py-1 text-xs font-medium rounded-full ${getRoleColor(selectedUser.role)}`}>{selectedUser.role.toUpperCase()}</span></div>
                    <select value={editDraft.role} onChange={e => setEditDraft({ ...editDraft, role: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                      <option value="user">User</option>
                      <option value="moderator">Moderator</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Verified (Original):</span><span className={`flex items-center gap-1 ${selectedUser.isVerified ? 'text-green-600' : 'text-red-600'}`}>{selectedUser.isVerified ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}{selectedUser.isVerified ? 'Verified' : 'Not Verified'}</span></div>
                    <input disabled value={selectedUser.isVerified ? 'Verified' : 'Not Verified'} className="w-full px-3 py-2 border rounded-lg bg-gray-100 text-gray-500" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Joined (Original):</span><span className="font-medium">{new Date(selectedUser.joinedAt).toLocaleDateString()}</span></div>
                    <input disabled value={new Date(selectedUser.joinedAt).toLocaleDateString()} className="w-full px-3 py-2 border rounded-lg bg-gray-100 text-gray-500" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-gray-600">Voting Rights (Original):</span><span className="font-medium">{selectedUser.votingRights.maxVotes}</span></div>
                    <input type="number" min="0" max="10" value={editDraft.votingRights} onChange={e => setEditDraft({ ...editDraft, votingRights: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="Voting Rights (0-10)" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-lg bg-gradient-to-br from-purple-600/20 to-purple-700/20 p-4 border border-purple-300/30">
                <div className="text-sm text-gray-800">Voting Points</div>
                <div className="text-xs text-gray-600 mt-1">Total:</div>
                <div className="text-2xl font-bold text-gray-900">{selectedUser?.points?.voting || 0}</div>
              </div>
              <div className="rounded-lg bg-gradient-to-br from-blue-600/20 to-blue-700/20 p-4 border border-blue-300/30">
                <div className="text-sm text-gray-800">Contribution Points</div>
                <div className="text-xs text-gray-600 mt-1">Total:</div>
                <div className="text-2xl font-bold text-gray-900">{selectedUser?.points?.contributions || 0}</div>
              </div>
              <div className="rounded-lg bg-gradient-to-br from-green-600/20 to-green-700/20 p-4 border border-green-300/30">
                <div className="text-sm text-gray-800">Referral Points</div>
                <div className="text-xs text-gray-600 mt-1">Total:</div>
                <div className="text-2xl font-bold text-gray-900">{selectedUser?.points?.referral || 0}</div>
              </div>
            </div>

            {selectedUser.notes && (
              <div>
                <h5 className="font-medium text-gray-700 mb-3">Admin Notes</h5>
                <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">{selectedUser.notes}</p>
              </div>
            )}
          </div>
        );

      case 'activity':
        return (
          <div className="space-y-6">
            <div className="text-center bg-purple-50 p-6 rounded-lg">
              <div className="text-sm text-gray-600 mb-2">Total Points</div>
              <div className="text-4xl font-bold text-gray-900">{(selectedUser.points.total || 0).toLocaleString()}</div>
              <div className="text-gray-500 text-sm">Live points from user activity</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg p-4 border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-100 rounded">
                      <Vote className="w-6 h-6 text-purple-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">VOTE</div>
                      <div className="text-gray-500 text-sm">Cast votes and earn points</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-yellow-600 font-semibold">Active rounds: {activeRoundsCount}</div>
                    <div className="text-gray-400 text-xs">Voting status</div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded">
                      <DollarSign className="w-6 h-6 text-green-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">CONTRIBUTE</div>
                      <div className="text-gray-500 text-sm">Contribute and earn points</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-yellow-600 font-semibold">Contribution points: {(selectedUser.points.contributions || 0).toLocaleString()}</div>
                    <div className="text-gray-400 text-xs">Balance</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg p-4 border">
              <h4 className="font-semibold text-gray-900 mb-4">Your Stats</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Allowed:</span>
                      <span className="font-semibold">{selectedUser.votingRights?.maxVotes || selectedUser.votingRights || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Used:</span>
                      <span className="font-semibold">{selectedUser.activity?.votesParticipated || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Remaining:</span>
                      <span className="font-bold text-blue-600">{Math.max(0, (selectedUser.votingRights?.maxVotes || selectedUser.votingRights || 0) - (selectedUser.activity?.votesParticipated || 0))}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Active Rounds:</span>
                      <span className="font-semibold">{activeRoundsCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Your Points:</span>
                      <span className="font-bold text-green-600">{(selectedUser.points.total || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white rounded-lg p-4 border">
                <div className="font-semibold text-gray-900 mb-2">Voting Points</div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600 text-sm">Total:</span>
                  <span className="font-semibold">{(selectedUser.points.voting || 0).toLocaleString()}</span>
                </div>
                <div className="mt-2">
                  <input type="number" placeholder="Override" value={overrideDraft.stats_votingPoints} onChange={e => setOverrideDraft({ ...overrideDraft, stats_votingPoints: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 border">
                <div className="font-semibold text-gray-900 mb-2">Contribution Points</div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600 text-sm">Total:</span>
                  <span className="font-semibold">{(selectedUser.points.contributions || 0).toLocaleString()}</span>
                </div>
                <div className="mt-2">
                  <input type="number" placeholder="Override" value={overrideDraft.stats_contributionPoints} onChange={e => setOverrideDraft({ ...overrideDraft, stats_contributionPoints: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 border">
                <div className="font-semibold text-gray-900 mb-2">Referral Points</div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600 text-sm">Total:</span>
                  <span className="font-semibold">{(selectedUser.points.referral || 0).toLocaleString()}</span>
                </div>
                <div className="mt-2">
                  <input type="number" placeholder="Override" value={overrideDraft.stats_referralPoints} onChange={e => setOverrideDraft({ ...overrideDraft, stats_referralPoints: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg p-4 border">
              <h4 className="font-semibold text-gray-900 mb-3">Admin Overrides</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-gray-700">Total Points</label>
                  <input type="number" placeholder="Override total points" value={overrideDraft.points} onChange={e => setOverrideDraft({ ...overrideDraft, points: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
                <div>
                  <label className="text-sm text-gray-700">Voting Rights Allowed</label>
                  <input type="number" min="0" max="10" placeholder="Override voting rights" value={overrideDraft.votingRights} onChange={e => setOverrideDraft({ ...overrideDraft, votingRights: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
                <div>
                  <label className="text-sm text-gray-700">Total Votes</label>
                  <input type="number" placeholder="Override total votes" value={overrideDraft.stats_totalVotes} onChange={e => setOverrideDraft({ ...overrideDraft, stats_totalVotes: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
                <div>
                  <label className="text-sm text-gray-700">Total Contributions</label>
                  <input type="number" placeholder="Override contributions" value={overrideDraft.stats_totalContributions} onChange={e => setOverrideDraft({ ...overrideDraft, stats_totalContributions: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
                <div>
                  <label className="text-sm text-gray-700">Contribution USD Value</label>
                  <input type="number" step="0.01" placeholder="Override USD value" value={overrideDraft.stats_contributionAmount} onChange={e => setOverrideDraft({ ...overrideDraft, stats_contributionAmount: e.target.value })} className="w-full px-3 py-2 border rounded" />
                </div>
              </div>
              <div className="mt-4">
                <button onClick={saveOverrides} className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700">Change</button>
              </div>
            </div>
          </div>
        );

      case 'voting':
        return (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-6 rounded-lg">
              <h4 className="font-semibold text-gray-900 mb-4">Voting Rights Management</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Voting Enabled:</span>
                      <span className={`flex items-center gap-1 ${selectedUser.votingRights.enabled ? 'text-green-600' : 'text-red-600'}`}>
                        {selectedUser.votingRights.enabled ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                        {selectedUser.votingRights.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Max Votes:</span>
                      <span className="font-medium">{selectedUser.votingRights.maxVotes}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Votes Used:</span>
                      <span className="font-medium">{selectedUser.votingRights.votesUsed}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Remaining:</span>
                      <span className="font-bold text-blue-600">{selectedUser.votingRights.maxVotes - selectedUser.votingRights.votesUsed}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <label className="text-gray-700">Set Max Votes</label>
                      <input
                        type="number"
                        min="0"
                        max="10"
                        value={editDraft.votingRights}
                        onChange={e => setEditDraft({ ...editDraft, votingRights: e.target.value })}
                        className="w-24 px-3 py-2 border rounded-lg"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="text-gray-700">Enable Voting</label>
                      <input
                        type="checkbox"
                        checked={selectedUser.votingRights.enabled}
                        onChange={e => handleVotingRightsUpdate(selectedUser.id, e.target.checked, parseInt(editDraft.votingRights, 10) || 0)}
                        disabled={selectedUser.status !== 'active'}
                      />
                    </div>
                    <div>
                      <button
                        onClick={() => handleVotingRightsUpdate(selectedUser.id, true, parseInt(editDraft.votingRights, 10) || 0)}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                        disabled={selectedUser.status !== 'active'}
                      >
                        Save Voting Rights
                      </button>
                      <button
                        onClick={() => handleVotingRightsUpdate(selectedUser.id, false, 0)}
                        className="ml-3 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                      >
                        Disable Voting
                      </button>
                    </div>
                  </div>
                  {selectedUser.status !== 'active' && (
                    <div className="mt-3 text-sm text-red-600">User is suspended. Voting is disabled.</div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Voting History</h4>
              <div className="bg-gray-50 p-4 rounded-lg text-center">
                <Vote className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-500">Voting history would be displayed here</p>
              </div>
            </div>
          </div>
        );

      

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">User Profile Management</h2>
          <p className="text-gray-600 mt-1">Manage user profiles, voting rights, and account details</p>
        </div>
        <div className="flex items-center gap-3">
          <motion.button
            onClick={loadUsers}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors duration-200 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </motion.button>
          <motion.button
            onClick={exportUsers}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all duration-200"
          >
            <Download className="w-4 h-4" />
            Export
          </motion.button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search by username, name, or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-gray-400" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="all">All Roles</option>
              <option value="user">User</option>
              <option value="vip">VIP</option>
              <option value="moderator">Moderator</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Points</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Votes</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contributions</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Voting Rights</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredUsers.map((user, index) => (
                <motion.tr
                  key={user.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="hover:bg-gray-50 transition-colors duration-200"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-purple-400 to-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                        {user.fullName.charAt(0)}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">{user.fullName}</div>
                        <div className="text-sm text-gray-500">@{user.username}</div>
                        <div className="text-xs text-gray-400">{user.email}</div>
                      </div>
                    </div>
                  </td>

                  

                  <td className="px-6 py-4">
                    <div className="text-center">
                      <div className="text-lg font-bold text-gray-900">{user.points.total}</div>
                      <div className="text-xs text-gray-500">Rank #{user.points.rank}</div>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        <div className="text-xs text-purple-700 bg-purple-50 border border-purple-200 rounded px-2 py-1">
                          Voting: {user.points.voting || 0}
                        </div>
                        <div className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded px-2 py-1">
                          Contribution: {user.points.contributions || 0}
                        </div>
                        <div className="text-xs text-green-700 bg-green-50 border border-green-200 rounded px-2 py-1">
                          Referral: {user.points.referral || 0}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <div className="text-center">
                      <div className="text-lg font-bold text-gray-900">{user.activity.votesParticipated}</div>
                      <div className="text-xs text-gray-500">Total Votes</div>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <div className="text-center">
                      <div className="text-lg font-bold text-gray-900">{user.contributions.total}</div>
                      <div className="text-xs text-gray-500">Contributions</div>
                    </div>
                  </td
                  >

                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <div className={`flex items-center gap-1 ${user.votingRights.enabled ? 'text-green-600' : 'text-red-600'}`}>
                        {user.votingRights.enabled ? <UserCheck className="w-4 h-4" /> : <UserX className="w-4 h-4" />}
                        <span className="text-sm font-medium">
                          {user.votingRights.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      {user.votingRights.enabled && (
                        <div className="text-xs text-gray-500">
                          {user.votingRights.votesUsed}/{user.votingRights.maxVotes} used
                        </div>
                      )}
                    </div>
                  </td>

                  

                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <motion.button
                        onClick={() => {
                          setSelectedUser(user);
                          setShowUserModal(true);
                          setActiveTab('activity');
                        }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors duration-200"
                        title="View activity"
                      >
                        <Eye className="w-4 h-4" />
                      </motion.button>

                      {user.status === 'active' ? (
                        <motion.button
                          onClick={() => handleStatusUpdate(user.id, 'suspended')}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors duration-200"
                          title="Suspend user"
                        >
                          <Ban className="w-4 h-4" />
                        </motion.button>
                      ) : (
                        <motion.button
                          onClick={() => handleStatusUpdate(user.id, 'active')}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="p-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-colors duration-200"
                          title="Activate user"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </motion.button>
                      )}

                      <motion.button
                        onClick={() => {
                          setSelectedUser(user);
                          setShowUserModal(true);
                          setActiveTab('voting');
                        }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="p-2 bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-100 transition-colors duration-200"
                        title="Manage voting rights"
                      >
                        <Vote className="w-4 h-4" />
                      </motion.button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <User className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">No users found matching your criteria</p>
          </div>
        )}
      </div>

      {/* User Details Modal */}
      <AnimatePresence>
        {showUserModal && selectedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl p-6 w-full max-w-6xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-400 to-blue-500 rounded-full flex items-center justify-center text-white font-medium text-lg">
                    {selectedUser.fullName.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{selectedUser.fullName}</h3>
                    <p className="text-gray-600">@{selectedUser.username}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowUserModal(false)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                >
                  <Eye className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-gray-200 mb-6">
                {[
                  { id: 'profile', label: 'Profile', icon: User },
                  { id: 'activity', label: 'Activity', icon: Activity },
                  { id: 'voting', label: 'Voting Rights', icon: Vote }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-colors duration-200 ${
                      activeTab === tab.id
                        ? 'border-purple-500 text-purple-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              {renderUserDetails()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UserProfileManagement;