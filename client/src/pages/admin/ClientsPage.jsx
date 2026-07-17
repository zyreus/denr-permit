import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { PlusIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { reportAPI } from '../../services/api';
import Modal from '../../components/ui/Modal';
import { useForm } from 'react-hook-form';

function ClientForm({ client, onSuccess }) {
  const { register, handleSubmit } = useForm({ defaultValues: client || {} });
  const mutation = useMutation({
    mutationFn: (data) => client ? reportAPI.updateClient(client.id, data) : reportAPI.createClient(data),
    onSuccess: () => { toast.success(client ? 'Updated' : 'Created'); onSuccess(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const onSubmit = (data) => {
    const payload = { ...data };
    if (client && !payload.password) delete payload.password;
    mutation.mutate(payload);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div><label className="label">Full Name</label><input className="input-field" {...register('fullname', { required: true })} /></div>
      <div><label className="label">Email</label><input type="email" className="input-field" {...register('email', { required: true })} /></div>
      <div><label className="label">Password</label><input type="password" className="input-field" {...register('password', { required: !client })} /></div>
      <div><label className="label">Contact Number</label><input className="input-field" {...register('contactNumber')} /></div>
      <div><label className="label">Address</label><textarea className="input-field" rows={2} {...register('address')} /></div>
      <button type="submit" disabled={mutation.isPending} className="btn-primary w-full">{mutation.isPending ? 'Saving...' : 'Save'}</button>
    </form>
  );
}

export default function ClientsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editClient, setEditClient] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => reportAPI.clients().then((r) => r.data.data),
  });

  const columns = [
    { name: 'Name', selector: (r) => r.fullname },
    { name: 'Email', selector: (r) => r.email },
    { name: 'Contact', selector: (r) => r.contactNumber || 'N/A' },
    { name: 'Address', selector: (r) => r.address || 'N/A', grow: 2 },
    {
      name: 'Actions', cell: (row) => (
        <button onClick={() => { setEditClient(row); setShowForm(true); }} className="text-primary text-xs hover:underline">Edit</button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Clients</h1>
        <button onClick={() => { setEditClient(null); setShowForm(true); }} className="btn-primary text-sm flex items-center gap-1">
          <PlusIcon className="w-4 h-4" /> Add Client
        </button>
      </div>
      <div className="card !p-0 overflow-hidden">
        <DataTable columns={columns} data={data || []} progressPending={isLoading} highlightOnHover pagination />
      </div>
      <Modal isOpen={showForm} onClose={() => { setShowForm(false); setEditClient(null); }} title={editClient ? 'Edit Client' : 'Add Client'}>
        <ClientForm client={editClient} onSuccess={() => { setShowForm(false); setEditClient(null); queryClient.invalidateQueries(['clients']); }} />
      </Modal>
    </div>
  );
}
