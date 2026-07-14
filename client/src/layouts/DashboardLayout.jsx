import { useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HomeIcon, DocumentTextIcon, BanknotesIcon, ChartBarIcon,
  UsersIcon, BellIcon, Cog6ToothIcon, ArrowRightOnRectangleIcon,
  Bars3Icon, XMarkIcon, MagnifyingGlassIcon, SunIcon, MoonIcon,
  ClipboardDocumentListIcon, UserGroupIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../contexts/AuthContext';
import { isSuperAdmin } from '../utils/helpers';

const adminLinks = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: '/admin/permits', label: 'Permits', icon: DocumentTextIcon },
  { to: '/admin/collections', label: 'Collections', icon: BanknotesIcon },
  { to: '/admin/reports', label: 'Reports', icon: ChartBarIcon },
  { to: '/admin/clients', label: 'Clients', icon: UserGroupIcon },
  { to: '/admin/notifications', label: 'Notification Logs', icon: BellIcon },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ClipboardDocumentListIcon, superOnly: true },
  { to: '/admin/users', label: 'Users', icon: UsersIcon, superOnly: true },
];

const clientLinks = [
  { to: '/client/dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: '/client/profile', label: 'Profile', icon: Cog6ToothIcon },
  { to: '/client/notifications', label: 'Notifications', icon: BellIcon },
];

export default function DashboardLayout() {
  const { user, logout, darkMode, toggleDarkMode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isClient = user?.role === 'CLIENT';
  const links = (isClient ? clientLinks : adminLinks).filter(
    (l) => !l.superOnly || isSuperAdmin(user?.role)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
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
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transform transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex flex-col h-full">
          <div className="p-5 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">DENR</span>
              </div>
              <div>
                <h1 className="font-bold text-sm text-gray-900 leading-tight">Permit System</h1>
                <p className="text-xs text-gray-500">Monitoring Portal</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {links.map((link) => {
              const active = location.pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setSidebarOpen(false)}
                  className={`sidebar-link ${active ? 'sidebar-link-active' : 'sidebar-link-inactive'}`}
                >
                  <link.icon className="w-5 h-5" />
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-gray-100">
            <button onClick={handleLogout} className="sidebar-link sidebar-link-inactive w-full text-red-600 hover:bg-red-50 hover:text-red-700">
              <ArrowRightOnRectangleIcon className="w-5 h-5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="glass-nav sticky top-0 z-30 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100">
              {sidebarOpen ? <XMarkIcon className="w-5 h-5" /> : <Bars3Icon className="w-5 h-5" />}
            </button>
            <h2 className="text-lg font-semibold text-gray-800 hidden sm:block">
              {links.find((l) => location.pathname.startsWith(l.to))?.label || 'Dashboard'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={toggleDarkMode} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
              {darkMode ? <SunIcon className="w-5 h-5" /> : <MoonIcon className="w-5 h-5" />}
            </button>
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-gray-800">{user?.fullname}</p>
              <p className="text-xs text-gray-500">{user?.role?.replace('_', ' ')}</p>
            </div>
            <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-primary font-semibold text-sm">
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
