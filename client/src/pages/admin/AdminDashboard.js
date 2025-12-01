import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { 
  LayoutDashboard,
  Wallet,
  Vote,
  Users,
  Trophy,
  Receipt,
  LogOut,
  Menu,
  X,
  Search,
  Activity,
  DollarSign,
  Clock,
  Shield,
  Eye,
  EyeOff,
  
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

// Import admin components
import WalletManagement from './components/WalletManagement';
import VotingManagement from './components/VotingManagement';
import PointsRanking from './components/PointsRanking';
import ContributionReceipts from './components/ContributionReceipts';
import ContributionTimer from './components/ContributionTimer';
import JoinApplications from './components/JoinApplications';
import UserProfileManagement from './components/UserProfileManagement';

const AdminDashboard = () => {
  const { section } = useParams();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState(section || 'dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [dashboardStats, setDashboardStats] = useState({
    totalUsers: 0,
    activeVotes: 0,
    totalPoints: 0,
    totalVotesSubmitted: 0,
    pendingContributions: 0
  });

  const { admin, logout, hasPermission, requestPasswordOtp, changeAdminPassword } = useAdminAuth();
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changing, setChanging] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    // Load dashboard statistics
    loadDashboardStats();
    loadNotifications();

    // Auto-refresh on datastore updates
    const onUpdate = () => {
      loadDashboardStats();
      loadNotifications();
    };
    window.addEventListener('datastore:update', onUpdate);
    return () => window.removeEventListener('datastore:update', onUpdate);
  }, []);

  const loadDashboardStats = async () => {
    try {
      const token = localStorage.getItem('adminToken') || localStorage.getItem('token');
      const res = await axios.get('/api/users/stats', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined
      });
      const s = res.data?.data?.stats || {};
      setDashboardStats({
        totalUsers: s.totalUsers || 0,
        activeVotes: 0,
        totalPoints: s.totalPoints || 0,
        totalVotesSubmitted: 0,
        pendingContributions: 0
      });
    } catch (error) {
      setDashboardStats({ totalUsers: 0, activeVotes: 0, totalPoints: 0, totalVotesSubmitted: 0, pendingContributions: 0 });
    }
  };

  const loadNotifications = () => {
    setNotifications([]);
  };

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
  };

  const menuItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      permission: null
    },
    {
      id: 'users',
      label: 'User Management',
      icon: Users,
      permission: 'user_management'
    },
    {
      id: 'wallet',
      label: 'Wallet & QR Codes',
      icon: Wallet,
      permission: 'wallet_management'
    },
    {
      id: 'voting',
      label: 'Voting Management',
      icon: Vote,
      permission: 'voting_management'
    },
    {
      id: 'contribution-timer',
      label: 'Contribution Timer',
      icon: Clock,
      permission: 'contribution_management'
    },
    {
      id: 'join-applications',
      label: 'Join Applications',
      icon: Users,
      permission: 'user_management'
    },
    {
      id: 'points',
      label: 'Points & Ranking',
      icon: Trophy,
      permission: 'points_management'
    },
    {
      id: 'contributions',
      label: 'Contribution Receipts',
      icon: Receipt,
      permission: 'contribution_management'
    },
    {
      id: 'security',
      label: 'Reset Password',
      icon: Shield,
      permission: 'system_settings'
    }
  ];

  const filteredMenuItems = menuItems.filter(item => 
    !item.permission || hasPermission(item.permission)
  );

  useEffect(() => {
    const allowed = new Set(['dashboard','users','wallet','voting','contribution-timer','join-applications','points','contributions','security']);
    if (section && section !== activeSection) {
      setActiveSection(allowed.has(section) ? section : 'dashboard');
    }
  }, [section, activeSection]);

  const renderDashboardOverview = () => (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold mb-2">Welcome back, {admin?.username}!</h1>
            <p className="text-purple-100">Here's what's happening with your DOA platform today.</p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <motion.div
          whileHover={{ scale: 1.02 }}
          className="bg-white rounded-xl p-6 shadow-lg border border-gray-200"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{dashboardStats.totalUsers.toLocaleString()}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-lg">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </motion.div>

        <motion.div
          whileHover={{ scale: 1.02 }}
          className="bg-white rounded-xl p-6 shadow-lg border border-gray-200"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Active Votes</p>
              <p className="text-2xl font-bold text-gray-900">{dashboardStats.activeVotes}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-lg">
              <Vote className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </motion.div>

        <motion.div
          whileHover={{ scale: 1.02 }}
          className="bg-white rounded-xl p-6 shadow-lg border border-gray-200"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Total Votes Submitted</p>
              <p className="text-2xl font-bold text-gray-900">{(dashboardStats.totalVotesSubmitted || 0).toLocaleString()}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-lg">
              <Activity className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </motion.div>

        <motion.div
          whileHover={{ scale: 1.02 }}
          className="bg-white rounded-xl p-6 shadow-lg border border-gray-200"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Total Points</p>
              <p className="text-2xl font-bold text-gray-900">{dashboardStats.totalPoints.toLocaleString()}</p>
            </div>
            <div className="bg-yellow-100 p-3 rounded-lg">
              <DollarSign className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </motion.div>

        <motion.div
          whileHover={{ scale: 1.02 }}
          className="bg-white rounded-xl p-6 shadow-lg border border-gray-200"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm font-medium">Pending Contributions</p>
              <p className="text-2xl font-bold text-gray-900">{dashboardStats.pendingContributions}</p>
            </div>
            <div className="bg-purple-100 p-3 rounded-lg">
              <Receipt className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-lg border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
          <div className="space-y-4">
            {notifications.length === 0 && (
              <div className="p-3 bg-gray-50 rounded-lg text-sm text-gray-500">No activity yet</div>
            )}
          </div>
        </div>

        

        
      </div>
    </div>
  );

  const renderSecurity = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 shadow-lg border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">RESET PASSWORD</h3>
        <p className="text-sm text-gray-600 mb-4">Send OTP to admin email, enter OTP, and update password.</p>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input value={process.env.REACT_APP_ADMIN_EMAIL || ''} readOnly placeholder="Admin Email" className="px-4 py-2 border rounded bg-gray-100" />
            <button onClick={async () => { try { setChanging(true); await requestPasswordOtp(); toast.success('OTP sent to info@victimdao.org'); } catch { toast.error('Failed to send OTP'); } finally { setChanging(false); } }} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Send OTP</button>
          </div>
          <div className="flex gap-2">
            <button onClick={async () => { try { setChanging(true); await requestPasswordOtp(); toast.success('OTP sent to info@victimdao.org'); } catch { toast.error('Failed to send OTP'); } finally { setChanging(false); } }} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Send OTP</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter OTP" className="px-4 py-2 border rounded" />
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New Password" className="w-full px-4 py-2 border rounded pr-10" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-600">
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <button disabled={changing} onClick={async () => { if (!otp || !newPassword) { toast.error('Enter OTP and new password'); return; } try { setChanging(true); await changeAdminPassword(otp, newPassword); setOtp(''); setNewPassword(''); toast.success('Password updated'); } catch (e) { toast.error('Failed to update'); } finally { setChanging(false); } }} className="px-4 py-2 bg-green-600 text-white rounded-lg">Update Password</button>
        </div>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return renderDashboardOverview();
      case 'wallet':
        return <WalletManagement />;
      case 'users':
        return <UserProfileManagement />;
      case 'voting':
        return <VotingManagement />;
    case 'contribution-timer':
      return <ContributionTimer />;
      case 'points':
        return <PointsRanking />;
      case 'contributions':
        return <ContributionReceipts />;
      case 'security':
        return renderSecurity();
      case 'join-applications':
        return <JoinApplications />;
      default:
        return renderDashboardOverview();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed lg:relative z-30 w-64 h-full bg-white shadow-xl border-r border-gray-200"
          >
            <div className="flex flex-col h-full">
              {/* Sidebar Header */}
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg flex items-center justify-center">
                    <Shield className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">DOA Admin</h2>
                    <p className="text-xs text-gray-500">Control Panel</p>
                  </div>
                </div>
              </div>

              {/* Navigation Menu */}
              <nav className="flex-1 p-4 space-y-2">
                {filteredMenuItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  
                  return (
                  <motion.button
                      key={item.id}
                      onClick={() => { setActiveSection(item.id); navigate(`/admin/${item.id}`); }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-all duration-200 ${
                        isActive
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="font-medium">{item.label}</span>
                    </motion.button>
                  );
                })}
              </nav>

              {/* Admin Info & Logout */}
              <div className="p-4 border-t border-gray-200">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                    <span className="text-purple-600 font-medium text-sm">
                      {admin?.username?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{admin?.username}</p>
                    <p className="text-xs text-gray-500">{admin?.role}</p>
                  </div>
                </div>
                <motion.button
                  onClick={handleLogout}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="text-sm font-medium">Logout</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200"
              >
                {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <h1 className="text-xl font-semibold text-gray-900 capitalize">
                {activeSection === 'dashboard' ? 'Dashboard Overview' : activeSection.replace(/([A-Z])/g, ' $1')}
              </h1>
            </div>

            <div className="flex items-center gap-4">
              {/* Search */}
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>

              
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6 overflow-auto">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {renderContent()}
          </motion.div>
        </main>
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
};

export default AdminDashboard;