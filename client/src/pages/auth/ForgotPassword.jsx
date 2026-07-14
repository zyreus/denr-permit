import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { authAPI } from '../../services/api';

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [userType, setUserType] = useState('admin');
  const { register, handleSubmit } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await authAPI.forgotPassword({ ...data, userType });
      setSent(true);
      toast.success('Reset link sent if email exists');
    } catch {
      toast.error('Failed to send reset link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gray-50">
      <div className="card w-full max-w-md">
        <img
          src="/denr-logo.png"
          alt="DENR"
          className="w-16 h-16 object-contain mx-auto mb-4"
        />
        <h2 className="text-2xl font-bold text-center mb-2">Forgot Password</h2>
        <p className="text-gray-500 text-center mb-6 text-sm">
          {sent ? 'Check your email for reset instructions.' : 'Enter your email to receive a reset link.'}
        </p>

        {!sent && (
          <>
            <div className="flex rounded-lg bg-gray-100 p-1 mb-4">
              {['admin', 'client'].map((type) => (
                <button key={type} onClick={() => setUserType(type)}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${userType === type ? 'bg-white shadow text-primary' : 'text-gray-500'}`}>
                  {type === 'admin' ? 'Administrator' : 'Client'}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input type="email" className="input-field" {...register('email', { required: true })} />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          </>
        )}

        <Link to="/login" className="block text-center text-sm text-primary mt-4 hover:underline">
          Back to login
        </Link>
      </div>
    </div>
  );
}
