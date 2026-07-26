import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HomeIcon, DocumentTextIcon, ChartBarIcon,
  UsersIcon, BellIcon, Cog6ToothIcon, ArrowRightOnRectangleIcon,
  Bars3Icon, XMarkIcon, SunIcon, MoonIcon,
  ClipboardDocumentListIcon, MapIcon, MegaphoneIcon,
  ChevronLeftIcon, ChevronRightIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../contexts/AuthContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { isSuperAdmin } from '../utils/helpers';
import { clientNotificationAPI } from '../services/api';
import { authAPI } from '../services/api';

const adminLinks = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: '/admin/permits', label: 'Permits', icon: DocumentTextIcon },
  { to: '/admin/geo-tracking', label: 'Geo Tracking', icon: MapIcon },
  { to: '/admin/reports', label: 'Reports', icon: ChartBarIcon },
  { to: '/admin/notification-center', label: 'Notifications', icon: MegaphoneIcon },
  { to: '/admin/notifications', label: 'Notification Logs', icon: BellIcon },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ClipboardDocumentListIcon, superOnly: true },
  { to: '/admin/users', label: 'Users', icon: UsersIcon, superOnly: true },
];

const clientLinks = [
  { to: '/client/dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: '/client/profile', label: 'Profile', icon: Cog6ToothIcon },
  { to: '/client/notifications', label: 'Notifications', icon: BellIcon, badge: true },
];

export default function DashboardLayout() {
  const { user, logout, darkMode, toggleDarkMode } = useAuth();
  const { confirm } = useConfirm();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isClient = user?.role === 'CLIENT';
  const links = (isClient ? clientLinks : adminLinks).filter(
    (l) => !l.superOnly || isSuperAdmin(user?.role)
  );

  const [activeModuleTitle, setActiveModuleTitle] = useState('Select Permit Module');

  useEffect(() => {
    const permitModule = localStorage.getItem('permitModule');
    setActiveModuleTitle(
      permitModule === 'lumber_dealer'
        ? 'Lumber Dealer (L.D.)'
        : permitModule === 'wood_processing'
          ? 'Wood Processing Permit'
          : 'Select Permit Module'
    );
  }, []);

  const { data: unreadData } = useQuery({
    queryKey: ['notificationUnread'],
    queryFn: () => clientNotificationAPI.unread().then((r) => r.data.data),
    enabled: isClient,
    refetchInterval: 60000,
  });
  const unreadCount = unreadData?.count || 0;

  const handleLogout = async () => {
    try { await authAPI.logoutModule(); } catch { /* keep account signed in locally */ }
    localStorage.removeItem('permitModule');
    navigate('/permit-selection');
  };

  const handleLogoutAccount = async () => {
    const ok = await confirm({
      type: 'warning',
      title: 'Log Out Account',
      message: 'Are you sure you want to sign out from your account?',
      confirmText: 'Log Out Account',
      cancelText: 'Stay Logged In',
    });
    if (!ok) return;
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex transition-colors duration-200">
      {/* Mobile overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`fixed lg:sticky lg:top-0 lg:h-screen inset-y-0 left-0 z-50 w-64 ${sidebarCollapsed ? 'lg:w-0 lg:border-r-0' : 'lg:w-64'} bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 transform transition-all duration-200 overflow-hidden ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex flex-col h-full">
          <div className="p-5 border-b border-gray-100 dark:border-gray-800 shrink-0">
            <div className="flex items-center gap-3">
              <img
                src="/denr-logo.png"
                alt="DENR"
                className="w-10 h-10 object-contain flex-shrink-0"
              />
              <div className="min-w-0">
                <h1 className="font-bold text-sm text-gray-900 dark:text-gray-100 leading-tight">Permit System</h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">Monitoring Portal</p>
                <div className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                  <span className="truncate">{activeModuleTitle}</span>
                </div>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-hidden">
            {links.map((link) => {
              const active = location.pathname.startsWith(link.to);
              const showBadge = link.badge && unreadCount > 0;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setSidebarOpen(false)}
                  className={`sidebar-link ${active ? 'sidebar-link-active' : 'sidebar-link-inactive'}`}
                >
                  <link.icon className="w-5 h-5" />
                  <span className="flex-1">{link.label}</span>
                  {showBadge && (
                    <span className="ml-auto text-[11px] font-bold min-w-[1.25rem] h-5 px-1.5 rounded-full bg-red-500 text-white flex items-center justify-center">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto p-3 border-t border-gray-100 dark:border-gray-800 shrink-0 space-y-2">
            <button onClick={handleLogout} className="sidebar-link sidebar-link-inactive w-full">
              <ArrowRightOnRectangleIcon className="w-5 h-5" />
              Logout
            </button>
            <button onClick={handleLogoutAccount} className="sidebar-link sidebar-link-inactive w-full text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300">
              <ArrowRightOnRectangleIcon className="w-5 h-5" />
              Log Out Account
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="glass-nav sticky top-0 z-30 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200">
              {sidebarOpen ? <XMarkIcon className="w-5 h-5" /> : <Bars3Icon className="w-5 h-5" />}
            </button>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 hidden sm:block">
              {links.find((l) => location.pathname.startsWith(l.to))?.label || 'Dashboard'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 transition-colors"
            >
              {darkMode ? <SunIcon className="w-5 h-5" /> : <MoonIcon className="w-5 h-5" />}
            </button>
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{user?.fullname}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{user?.role?.replace('_', ' ')}</p>
            </div>
            <div className="w-9 h-9 bg-primary/10 dark:bg-primary/20 rounded-full flex items-center justify-center">
              <span className="text-primary dark:text-primary-light font-semibold text-sm">
                {user?.fullname?.charAt(0)?.toUpperCase()}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
