import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import LoadingScreen from './components/ui/LoadingScreen';
import { useAuth } from './contexts/AuthContext';

// Eager: auth shell only (fast first paint)
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import ForceChangePassword from './pages/auth/ForceChangePassword';
import VerifyPermit from './pages/public/VerifyPermit';
import PermitModuleSelection from './pages/shared/PermitModuleSelection';

// Lazy: heavy admin/client pages (code-split)
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const PermitsPage = lazy(() => import('./pages/admin/PermitsPage'));
const CollectionsPage = lazy(() => import('./pages/admin/CollectionsPage'));
const GeoTrackingPage = lazy(() => import('./pages/admin/GeoTrackingPage'));
const ReportsPage = lazy(() => import('./pages/admin/ReportsPage'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const AuditLogsPage = lazy(() => import('./pages/admin/AuditLogsPage'));
const NotificationLogsPage = lazy(() => import('./pages/admin/NotificationLogsPage'));
const AdminNotificationsPage = lazy(() => import('./pages/admin/AdminNotificationsPage'));
const ClientDashboard = lazy(() => import('./pages/client/ClientDashboard'));
const ClientNotificationsPage = lazy(() => import('./pages/client/ClientNotificationsPage'));
const ProfilePage = lazy(() => import('./pages/shared/ProfilePage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      gcTime: 5 * 60_000,
    },
  },
});

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;

  const permitModule = localStorage.getItem('permitModule');
  if (!permitModule) return <Navigate to="/permit-selection" replace />;

  return <Navigate to={user.role === 'CLIENT' ? '/client/dashboard' : '/admin/dashboard'} replace />;
}

function LazyPage({ children }) {
  return <Suspense fallback={<LoadingScreen />}>{children}</Suspense>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/force-change-password" element={
        <ProtectedRoute>
          <ForceChangePassword />
        </ProtectedRoute>
      } />
      <Route path="/permit-selection" element={
        <ProtectedRoute>
          <PermitModuleSelection />
        </ProtectedRoute>
      } />
      <Route path="/verify/:permNo" element={<VerifyPermit />} />

      {/* Admin routes */}
      <Route path="/admin" element={
        <ProtectedRoute roles={['SUPER_ADMIN', 'DISTRICT_ADMIN']}>
          <DashboardLayout />
        </ProtectedRoute>
      }>
        <Route path="dashboard" element={<LazyPage><AdminDashboard /></LazyPage>} />
        <Route path="permits" element={<LazyPage><PermitsPage /></LazyPage>} />
        <Route path="geo-tracking" element={<LazyPage><GeoTrackingPage /></LazyPage>} />
        <Route path="collections" element={<LazyPage><CollectionsPage /></LazyPage>} />
        <Route path="reports" element={<LazyPage><ReportsPage /></LazyPage>} />
        <Route path="clients" element={<Navigate to="/admin/users?role=CLIENT" replace />} />
        <Route path="users" element={<LazyPage><UsersPage /></LazyPage>} />
        <Route path="notifications" element={<LazyPage><NotificationLogsPage /></LazyPage>} />
        <Route path="notification-center" element={<LazyPage><AdminNotificationsPage /></LazyPage>} />
        <Route path="audit-logs" element={<LazyPage><AuditLogsPage /></LazyPage>} />
        <Route path="profile" element={<LazyPage><ProfilePage /></LazyPage>} />
      </Route>

      {/* Client routes */}
      <Route path="/client" element={
        <ProtectedRoute roles={['CLIENT']}>
          <DashboardLayout />
        </ProtectedRoute>
      }>
        <Route path="dashboard" element={<LazyPage><ClientDashboard /></LazyPage>} />
        <Route path="notifications" element={<LazyPage><ClientNotificationsPage /></LazyPage>} />
        <Route path="profile" element={<LazyPage><ProfilePage /></LazyPage>} />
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
