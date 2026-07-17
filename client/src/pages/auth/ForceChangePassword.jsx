import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useMutation } from '@tanstack/react-query';
import { authAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { isAdmin } from '../../utils/helpers';

export default function ForceChangePassword() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { register, handleSubmit, watch, formState: { errors } } = useForm();

  const mutation = useMutation({
    mutationFn: (data) => authAPI.changePassword({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    }),
    onSuccess: () => {
      const updatedUser = { ...user, mustChangePassword: false };
      setUser(updatedUser);
      toast.success('Password changed');
      navigate(isAdmin(updatedUser.role) ? '/admin/dashboard' : '/client/dashboard', { replace: true });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Password change failed'),
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="card w-full max-w-md">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Change Temporary Password</h1>
        <p className="text-sm text-gray-500 mb-6">Please change your temporary password before continuing.</p>
        <form onSubmit={handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
          <div>
            <label className="label">Temporary Password</label>
            <input type="password" className="input-field" {...register('currentPassword', { required: 'Temporary password is required' })} />
            {errors.currentPassword && <p className="text-red-500 text-xs mt-1">{errors.currentPassword.message}</p>}
          </div>
          <div>
            <label className="label">New Password</label>
            <input type="password" className="input-field" {...register('newPassword', { required: 'New password is required', minLength: { value: 6, message: 'Minimum 6 characters' } })} />
            {errors.newPassword && <p className="text-red-500 text-xs mt-1">{errors.newPassword.message}</p>}
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input type="password" className="input-field" {...register('confirmPassword', { required: 'Confirm your password', validate: (value) => value === watch('newPassword') || 'Passwords do not match' })} />
            {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message}</p>}
          </div>
          <button type="submit" disabled={mutation.isPending} className="btn-primary w-full">
            {mutation.isPending ? 'Updating...' : 'Change Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
