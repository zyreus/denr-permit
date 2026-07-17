import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import LoadingScreen from './components/ui/LoadingScreen';
import { useAuth } from './contexts/AuthContext';

// Auth pages
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard';
import PermitsPage from './pages/admin/PermitsPage';
import CollectionsPage from './pages/admin/CollectionsPage';
import GeoTrackingPage from './pages/admin/GeoTrackingPage';
import ReportsPage from './pages/admin/ReportsPage';
import UsersPage from './pages/admin/UsersPage';
import ClientsPage from './pages/admin/ClientsPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';
import NotificationLogsPage from './pages/admin/NotificationLogsPage';
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage';

// Client pages
import ClientDashboard from './pages/client/ClientDashboard';
import ClientNotificationsPage from './pages/client/ClientNotificationsPage';

// Shared pages
import ProfilePage from './pages/shared/ProfilePage';

// Public pages
import VerifyPermit from './pages/public/VerifyPermit';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30000 } },
});

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'CLIENT' ? '/client/dashboard' : '/admin/dashboard'} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify/:permNo" element={<VerifyPermit />} />

      {/* Admin routes */}
      <Route path="/admin" element={
        <ProtectedRoute roles={['SUPER_ADMIN', 'DISTRICT_ADMIN']}>
          <DashboardLayout />
        </ProtectedRoute>
      }>
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="permits" element={<PermitsPage />} />
        <Route path="geo-tracking" element={<GeoTrackingPage />} />
        <Route path="collections" element={<CollectionsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="notifications" element={<NotificationLogsPage />} />
        <Route path="notification-center" element={<AdminNotificationsPage />} />
        <Route path="audit-logs" element={<AuditLogsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      {/* Client routes */}
      <Route path="/client" element={
        <ProtectedRoute roles={['CLIENT']}>
          <DashboardLayout />
        </ProtectedRoute>
      }>
        <Route path="dashboard" element={<ClientDashboard />} />
        <Route path="notifications" element={<ClientNotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="/" element={<RootRedirect />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ConfirmProvider>
          <BrowserRouter>
            <AppRoutes />
            <Toaster position="top-right" toastOptions={{ duration: 4000, style: { fontSize: '14px' } }} />
          </BrowserRouter>
        </ConfirmProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
