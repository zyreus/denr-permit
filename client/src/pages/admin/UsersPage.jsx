import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { PlusIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { reportAPI } from '../../services/api';
import Modal from '../../components/ui/Modal';
import { useForm } from 'react-hook-form';
import { useConfirm } from '../../contexts/ConfirmContext';

function UserForm({ user, onSuccess }) {
  const { register, handleSubmit } = useForm({ defaultValues: user || { role: 'DISTRICT_ADMIN' } });
  const mutation = useMutation({
    mutationFn: (data) => user ? reportAPI.updateUser(user.id, data) : reportAPI.createUser(data),
    onSuccess: () => { toast.success(user ? 'Updated' : 'Created'); onSuccess(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });
  return (
    <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
      <div><label className="label">Full Name</label><input className="input-field" {...register('fullname', { required: true })} /></div>
      <div><label className="label">Email</label><input type="email" className="input-field" {...register('email', { required: true })} /></div>
      <div><label className="label">Password</label><input type="password" className="input-field" {...register('password', { required: !user })} placeholder={user ? 'Leave blank to keep' : ''} /></div>
      <div><label className="label">Role</label>
        <select className="input-field" {...register('role')}>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="DISTRICT_ADMIN">District Admin</option>
        </select>
      </div>
      <div><label className="label">District</label><input className="input-field" {...register('district')} /></div>
      <button type="submit" disabled={mutation.isPending} className="btn-primary w-full">{mutation.isPending ? 'Saving...' : 'Save'}</button>
    </form>
  );
}

export default function UsersPage() {
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const [showForm, setShowForm] = useState(false);
  const [editUser, setEditUser] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => reportAPI.users().then((r) => r.data.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => reportAPI.deleteUser(id),
    onSuccess: () => { queryClient.invalidateQueries(['users']); toast.success('Deleted'); },
  });

  const columns = [
    { name: 'Name', selector: (r) => r.fullname },
    { name: 'Email', selector: (r) => r.email },
    { name: 'Role', selector: (r) => r.role?.replace('_', ' ') },
    { name: 'District', selector: (r) => r.district || 'N/A' },
    {
      name: 'Actions', cell: (row) => (
        <div className="flex gap-1">
          <button onClick={() => { setEditUser(row); setShowForm(true); }} className="text-primary text-xs hover:underline">Edit</button>
          <button
            onClick={async () => {
              const ok = await confirm({
                type: 'delete',
                title: 'Delete User',
                message: `Are you sure you want to permanently delete ${row.fullname}?\n\nThis action cannot be undone.`,
                confirmText: 'Delete',
                cancelText: 'Cancel',
              });
              if (ok) deleteMutation.mutate(row.id);
            }}
            className="text-red-600 text-xs hover:underline"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">User Management</h1>
        <button onClick={() => { setEditUser(null); setShowForm(true); }} className="btn-primary text-sm flex items-center gap-1">
          <PlusIcon className="w-4 h-4" /> Add User
        </button>
      </div>
      <div className="card !p-0 overflow-hidden">
        <DataTable columns={columns} data={data || []} progressPending={isLoading} highlightOnHover pagination />
      </div>
      <Modal isOpen={showForm} onClose={() => { setShowForm(false); setEditUser(null); }} title={editUser ? 'Edit User' : 'Add User'}>
        <UserForm user={editUser} onSuccess={() => { setShowForm(false); setEditUser(null); queryClient.invalidateQueries(['users']); }} />
      </Modal>
    </div>
  );
}
