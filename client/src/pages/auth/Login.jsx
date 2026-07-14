import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { isAdmin } from '../../utils/helpers';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [userType, setUserType] = useState('admin');
  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const user = await login({ ...data, userType });
      toast.success('Welcome back!');
      navigate(isAdmin(user.role) ? '/admin/dashboard' : '/client/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-dark to-primary items-center justify-center p-12">
        <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} className="text-white max-w-md">
          <img
            src="/denr-logo.png"
            alt="Department of Environment and Natural Resources"
            className="w-24 h-24 object-contain mb-6 drop-shadow-lg"
          />
          <h1 className="text-3xl font-bold mb-4">Permit Collection & Expiration Monitoring</h1>
          <p className="text-white/80 text-lg leading-relaxed">
            Manage land permits, track collections, and receive automated expiration notifications.
          </p>
        </motion.div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 bg-gray-50">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <div className="card">
            <div className="text-center mb-8">
              <img
                src="/denr-logo.png"
                alt="DENR"
                className="w-16 h-16 object-contain mx-auto mb-4 lg:hidden"
              />
              <h2 className="text-2xl font-bold text-gray-900">Sign In</h2>
              <p className="text-gray-500 mt-1">Access your DENR permit portal</p>
            </div>

            <div className="flex rounded-lg bg-gray-100 p-1 mb-4">
              {['admin', 'client'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setUserType(type)}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                    userType === type ? 'bg-white shadow text-primary' : 'text-gray-500'
                  }`}
                >
                  {type === 'admin' ? 'Administrator' : 'Client'}
                </button>
              ))}
            </div>

            <div className="mb-4 p-3 rounded-lg bg-denr-light border border-primary/20 text-xs text-gray-600">
              {userType === 'admin' ? (
                <p><strong>Administrator login:</strong> admin@denr.gov.ph or district@denr.gov.ph</p>
              ) : (
                <p><strong>Client login:</strong> client@example.com</p>
              )}
              <p className="mt-1 text-gray-500">Password for all demo accounts: <strong>Admin@123</strong></p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="label">Email Address</label>
                <input
                  type="email"
                  className="input-field"
                  placeholder="you@example.com"
                  {...register('email', { required: 'Email is required' })}
                />
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <label className="label">Password</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Enter your password"
                  {...register('password', { required: 'Password is required' })}
                />
                {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
              </div>

              <div className="text-right">
                <Link to="/forgot-password" className="text-sm text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
