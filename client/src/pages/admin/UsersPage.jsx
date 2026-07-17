import { useMemo, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { PlusIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { usersAPI } from '../../services/api';
import Modal from '../../components/ui/Modal';
import { useForm } from 'react-hook-form';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useAuth } from '../../contexts/AuthContext';
import useDebouncedValue from '../../hooks/useDebouncedValue';

function UserForm({ user, onSuccess, confirm }) {
  const { register, handleSubmit } = useForm({ defaultValues: user || { role: 'DISTRICT_ADMIN' } });
  const mutation = useMutation({
    mutationFn: async (data) => {
      const payload = { ...data };
      if (user && !payload.password) delete payload.password;
      const nextRole = payload.role;
      delete payload.role;
      let response = user ? await usersAPI.update(user.id, payload) : await usersAPI.create({ ...payload, role: nextRole });
      if (user && nextRole && nextRole !== user.role) {
        const ok = await confirm({
          type: 'warning',
          title: 'Change Role',
          message: `Change ${user.fullname}'s role from ${user.role} to ${nextRole}? Permissions update immediately.`,
          confirmText: 'Change Role',
        });
        if (ok) response = await usersAPI.changeRole(user.id, nextRole);
      }
      return response;
    },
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
          <option value="INSPECTOR">Inspector</option>
          <option value="VIEWER">Viewer</option>
        </select>
      </div>
      <div><label className="label">Status</label>
        <select className="input-field" {...register('status')}>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="LOCKED">Locked</option>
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
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [filters, setFilters] = useState({ q: '', role: '', status: '' });
  const debouncedQ = useDebouncedValue(filters.q, 500);

  const queryParams = useMemo(() => ({
    q: debouncedQ || undefined,
    role: filters.role || undefined,
    status: filters.status || undefined,
    page,
    limit: perPage,
  }), [debouncedQ, filters.role, filters.status, page, perPage]);

  const { data, isLoading } = useQuery({
    queryKey: ['users', queryParams],
    queryFn: () => usersAPI.list(queryParams).then((r) => r.data.data),
    placeholderData: (prev) => prev,
  });

  const users = data?.users || [];
  const totalRows = data?.pagination?.total || 0;

  useEffect(() => { setPage(1); }, [debouncedQ, filters.role, filters.status]);

  const deleteMutation = useMutation({
    mutationFn: (id) => usersAPI.remove(id),
    onSuccess: () => { queryClient.invalidateQueries(['users']); toast.success('Deleted'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  });

  const resetMutation = useMutation({
    mutationFn: (id) => usersAPI.resetPassword(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries(['users']);
      toast.success(`Temporary password: ${res.data.data.temporaryPassword}`);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Reset failed'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => usersAPI.update(id, { status }),
    onSuccess: () => { queryClient.invalidateQueries(['users']); toast.success('Status updated'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Status update failed'),
  });

  const columns = useMemo(() => [
    { name: 'Name', selector: (r) => r.fullname },
    { name: 'Email', selector: (r) => r.email },
    { name: 'Username', selector: (r) => r.username || 'N/A' },
    { name: 'Role', selector: (r) => r.role?.replace('_', ' ') },
    { name: 'Status', selector: (r) => r.status || 'ACTIVE' },
    { name: 'District', selector: (r) => r.district || 'N/A' },
    {
      name: 'Actions', cell: (row) => (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => { setEditUser(row); setShowForm(true); }} className="text-primary text-xs hover:underline">Edit</button>
          <button
            onClick={async () => {
              const ok = await confirm({
                type: 'warning',
                title: 'Reset Password',
                message: `Generate and email a temporary password for ${row.fullname}?`,
                confirmText: 'Reset Password',
              });
              if (ok) resetMutation.mutate(row.id);
            }}
            className="text-blue-600 text-xs hover:underline"
          >
            Reset Password
          </button>
          <button
            onClick={() => statusMutation.mutate({ id: row.id, status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
            className="text-amber-600 text-xs hover:underline"
          >
            {row.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
          </button>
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
            disabled={user?.role !== 'SUPER_ADMIN'}
          >
            Delete
          </button>
        </div>
      ),
    },
  ], [confirm, deleteMutation, resetMutation, statusMutation, user?.role]);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">User Management</h1>
        {user?.role === 'SUPER_ADMIN' && (
          <button onClick={() => { setEditUser(null); setShowForm(true); }} className="btn-primary text-sm flex items-center gap-1">
            <PlusIcon className="w-4 h-4" /> Add Admin User
          </button>
        )}
      </div>
      <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
        <input className="input-field" placeholder="Search users" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
        <select className="input-field" value={filters.role} onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}>
          <option value="">All Roles</option>
          <option value="CLIENT">Client</option>
          <option value="DISTRICT_ADMIN">District Admin</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="INSPECTOR">Inspector</option>
          <option value="VIEWER">Viewer</option>
        </select>
        <select className="input-field" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="LOCKED">Locked</option>
        </select>
      </div>
      <div className="card !p-0 overflow-hidden">
        <DataTable
          columns={columns}
          data={users}
          progressPending={isLoading}
          highlightOnHover
          pagination
          paginationServer
          paginationTotalRows={totalRows}
          paginationDefaultPage={page}
          paginationPerPage={perPage}
          onChangePage={setPage}
          onChangeRowsPerPage={(n, p) => { setPerPage(n); setPage(p); }}
        />
      </div>
      <Modal isOpen={showForm} onClose={() => { setShowForm(false); setEditUser(null); }} title={editUser ? 'Edit User' : 'Add User'}>
        <UserForm user={editUser} confirm={confirm} onSuccess={() => { setShowForm(false); setEditUser(null); queryClient.invalidateQueries(['users']); }} />
      </Modal>
    </div>
  );
}
