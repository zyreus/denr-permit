import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [tab, setTab] = useState('profile');

  const { register, handleSubmit } = useForm({ defaultValues: user });

  const profileMutation = useMutation({
    mutationFn: (data) => authAPI.updateProfile(data),
    onSuccess: (res) => { setUser(res.data.data); toast.success('Profile updated'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  });

  const passwordForm = useForm();
  const passwordMutation = useMutation({
    mutationFn: (data) => authAPI.changePassword(data),
    onSuccess: () => { toast.success('Password changed'); passwordForm.reset(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Profile Settings</h1>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
        {['profile', 'password'].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t ? 'border-primary text-primary' : 'border-transparent text-gray-500 dark:text-gray-400'}`}>
            {t === 'profile' ? 'Profile Info' : 'Change Password'}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className="card">
          <form onSubmit={handleSubmit((d) => profileMutation.mutate(d))} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input className="input-field" {...register('fullname')} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input-field" {...register('email')} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="label">Role</label>
                <input className="input-field bg-gray-50" value={user?.role?.replace('_', ' ') || ''} readOnly />
              </div>
              <div>
                <label className="label">Status</label>
                <input className="input-field bg-gray-50" value={user?.status || 'ACTIVE'} readOnly />
              </div>
            </div>
            {user?.role === 'CLIENT' && (
              <>
                <div>
                  <label className="label">Profile Picture URL</label>
                  <input className="input-field" placeholder="https://..." {...register('profilePicture')} />
                </div>
                <div>
                  <label className="label">Contact Number</label>
                  <input className="input-field" {...register('contactNumber')} />
                </div>
                <div>
                  <label className="label">Address</label>
                  <textarea className="input-field" rows={3} {...register('address')} />
                </div>
              </>
            )}
            <button type="submit" disabled={profileMutation.isPending} className="btn-primary">
              {profileMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {tab === 'password' && (
        <div className="card">
          <form onSubmit={passwordForm.handleSubmit((d) => passwordMutation.mutate(d))} className="space-y-4">
            <div>
              <label className="label">Current Password</label>
              <input type="password" className="input-field" {...passwordForm.register('currentPassword', { required: true })} />
            </div>
            <div>
              <label className="label">New Password</label>
              <input type="password" className="input-field" {...passwordForm.register('newPassword', { required: true, minLength: 6 })} />
            </div>
            <button type="submit" disabled={passwordMutation.isPending} className="btn-primary">
              {passwordMutation.isPending ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
