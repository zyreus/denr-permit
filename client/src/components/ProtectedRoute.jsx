import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingScreen from '../components/ui/LoadingScreen';

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.mustChangePassword && location.pathname !== '/force-change-password') {
    return <Navigate to="/force-change-password" replace />;
  }

  const permitModule = localStorage.getItem('permitModule');
  const skipPermitSelection = location.pathname === '/permit-selection' || location.pathname === '/force-change-password';
  if (!skipPermitSelection && !permitModule) {
    return <Navigate to="/permit-selection" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    const redirect = user.role === 'CLIENT' ? '/client/dashboard' : '/admin/dashboard';
    return <Navigate to={redirect} replace />;
  }

  return children;
};

export default ProtectedRoute;
