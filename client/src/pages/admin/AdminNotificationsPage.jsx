import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { PlusIcon, PencilIcon, TrashIcon, PaperAirplaneIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { adminNotificationAPI, reportAPI, permitAPI } from '../../services/api';
import { formatDateTime } from '../../utils/helpers';
import Modal from '../../components/ui/Modal';
import { useConfirm } from '../../contexts/ConfirmContext';

const TYPE_OPTIONS = [
  { value: 'ANNOUNCEMENT', label: 'Announcement' },
  { value: 'DOCUMENT_REQUEST', label: 'Document Request' },
  { value: 'INSPECTION_UPDATE', label: 'Inspection Update' },
  { value: 'EXPIRATION_REMINDER', label: 'Expiration Reminder' },
  { value: 'EXPIRED_PERMIT', label: 'Expired Permit' },
  { value: 'RENEWAL_APPROVED', label: 'Renewal Approved' },
  { value: 'RENEWAL_REJECTED', label: 'Renewal Rejected' },
  { value: 'SYSTEM', label: 'System Notification' },
];

const AUDIENCE_OPTIONS = [
  { value: 'single', label: 'Single Client' },
  { value: 'all', label: 'All Clients' },
  { value: 'municipality', label: 'Clients by Municipality' },
  { value: 'district', label: 'Clients by District' },
  { value: 'expiring', label: 'Clients with Expiring Permits' },
  { value: 'expired', label: 'Clients with Expired Permits' },
];

function NotificationForm({ notification, onSuccess, clients, filters }) {
  const { register, handleSubmit, watch } = useForm({
    defaultValues: notification
      ? {
          title: notification.title,
          message: notification.message,
          type: notification.type,
          audience: 'single',
          clientId: notification.clientId,
        }
      : {
          title: '',
          message: '',
          type: 'ANNOUNCEMENT',
          audience: 'single',
          clientId: '',
          municipality: '',
          district: '',
          permitId: '',
        },
  });

  const audience = watch('audience');

  const mutation = useMutation({
    mutationFn: (data) => {
      if (notification) {
        return adminNotificationAPI.update(notification.id, {
          title: data.title,
          message: data.message,
          type: data.type,
        });
      }
      return adminNotificationAPI.create({
        title: data.title,
        message: data.message,
        type: data.type,
        audience: data.audience,
        clientId: data.clientId ? Number(data.clientId) : undefined,
        permitId: data.permitId ? Number(data.permitId) : undefined,
        municipality: data.municipality || undefined,
        district: data.district || undefined,
      });
    },
    onSuccess: (res) => {
      const count = res.data?.data?.count;
      toast.success(notification ? 'Notification updated' : `Sent to ${count} client(s)`);
      onSuccess();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  return (
    <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
      {!notification && (
        <div>
          <label className="label">Send To</label>
          <select className="input-field" {...register('audience', { required: true })}>
            {AUDIENCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      )}

      {!notification && audience === 'single' && (
        <div>
          <label className="label">Client</label>
          <select className="input-field" {...register('clientId', { required: true })}>
            <option value="">Select client...</option>
            {(clients || []).map((c) => (
              <option key={c.id} value={c.id}>{c.fullname} ({c.email})</option>
            ))}
          </select>
        </div>
      )}

      {!notification && audience === 'municipality' && (
        <div>
          <label className="label">Municipality</label>
          <select className="input-field" {...register('municipality', { required: true })}>
            <option value="">Select...</option>
            {(filters?.municipalities || []).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      )}

      {!notification && audience === 'district' && (
        <div>
          <label className="label">District</label>
          <select className="input-field" {...register('district', { required: true })}>
            <option value="">Select...</option>
            {(filters?.districts || []).map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="label">Type</label>
        <select className="input-field" {...register('type', { required: true })}>
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="label">Title</label>
        <input className="input-field" {...register('title', { required: true })} placeholder="Notification title" />
      </div>

      <div>
        <label className="label">Message</label>
        <textarea
          className="input-field"
          rows={5}
          {...register('message', { required: true })}
          placeholder="Full message for the client..."
        />
      </div>

      <button type="submit" disabled={mutation.isPending} className="btn-primary w-full flex items-center justify-center gap-2">
        <PaperAirplaneIcon className="w-4 h-4" />
        {mutation.isPending ? 'Sending...' : notification ? 'Save Changes' : 'Send Notification'}
      </button>
    </form>
  );
}

export default function AdminNotificationsPage() {
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [showForm, setShowForm] = useState(false);
  const [editNote, setEditNote] = useState(null);
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    clientId: '',
    muniCity: '',
    search: '',
  });

  const { data: clients } = useQuery({
    queryKey: ['clients'],
    queryFn: () => reportAPI.clients().then((r) => r.data.data),
  });

  const { data: permitFilters } = useQuery({
    queryKey: ['permitFilters'],
    queryFn: () => permitAPI.filters().then((r) => r.data.data),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['adminNotifications', page, perPage, filters],
    queryFn: () =>
      adminNotificationAPI
        .list({
          page,
          limit: perPage,
          type: filters.type || undefined,
          status: filters.status || undefined,
          clientId: filters.clientId || undefined,
          muniCity: filters.muniCity || undefined,
          search: filters.search || undefined,
        })
        .then((r) => r.data),
  });

  const deleteMut = useMutation({
    mutationFn: (id) => adminNotificationAPI.remove(id),
    onSuccess: () => {
      toast.success('Deleted');
      queryClient.invalidateQueries(['adminNotifications']);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  });

  const handleDelete = async (row) => {
    const ok = await confirm({
      type: 'danger',
      title: 'Delete Notification',
      message: `Delete "${row.title}" for ${row.client?.fullname || 'client'}?`,
      confirmText: 'Delete',
    });
    if (ok) deleteMut.mutate(row.id);
  };

  const columns = [
    {
      name: 'Title',
      selector: (r) => r.title,
      grow: 1.5,
      cell: (r) => (
        <div>
          <p className="font-medium text-sm">{r.title}</p>
          <p className="text-xs text-gray-400 line-clamp-1">{r.message}</p>
        </div>
      ),
    },
    { name: 'Client', selector: (r) => r.client?.fullname || '—', grow: 1 },
    { name: 'Permit', selector: (r) => r.permit?.permNo || '—', width: '120px' },
    {
      name: 'Type',
      selector: (r) => r.type,
      width: '140px',
      cell: (r) => (
        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800">
          {TYPE_OPTIONS.find((t) => t.value === r.type)?.label || r.type}
        </span>
      ),
    },
    {
      name: 'Status',
      width: '90px',
      cell: (r) => (
        <span className={`text-xs px-2 py-0.5 rounded-full ${r.isRead ? 'bg-gray-100 text-gray-500' : 'bg-primary/10 text-primary'}`}>
          {r.isRead ? 'Read' : 'Unread'}
        </span>
      ),
    },
    { name: 'Sent By', selector: (r) => r.sentBy || '—', width: '110px' },
    { name: 'Date', selector: (r) => formatDateTime(r.createdAt), width: '150px' },
    {
      name: 'Actions',
      width: '100px',
      cell: (row) => (
        <div className="flex gap-2">
          <button
            type="button"
            className="text-primary hover:underline"
            onClick={() => { setEditNote(row); setShowForm(true); }}
            title="Edit"
          >
            <PencilIcon className="w-4 h-4" />
          </button>
          <button type="button" className="text-red-500 hover:underline" onClick={() => handleDelete(row)} title="Delete">
            <TrashIcon className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Notification Management</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Create and send in-app notifications to clients
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setEditNote(null); setShowForm(true); }}
          className="btn-primary text-sm flex items-center gap-1"
        >
          <PlusIcon className="w-4 h-4" />
          Send Notification
        </button>
      </div>

      <div className="card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          className="input-field"
          placeholder="Search..."
          value={filters.search}
          onChange={(e) => { setFilters((f) => ({ ...f, search: e.target.value })); setPage(1); }}
        />
        <select
          className="input-field"
          value={filters.clientId}
          onChange={(e) => { setFilters((f) => ({ ...f, clientId: e.target.value })); setPage(1); }}
        >
          <option value="">All Clients</option>
          {(clients || []).map((c) => (
            <option key={c.id} value={c.id}>{c.fullname}</option>
          ))}
        </select>
        <select
          className="input-field"
          value={filters.muniCity}
          onChange={(e) => { setFilters((f) => ({ ...f, muniCity: e.target.value })); setPage(1); }}
        >
          <option value="">All Municipalities</option>
          {(permitFilters?.municipalities || []).map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <select
          className="input-field"
          value={filters.type}
          onChange={(e) => { setFilters((f) => ({ ...f, type: e.target.value })); setPage(1); }}
        >
          <option value="">All Types</option>
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select
          className="input-field"
          value={filters.status}
          onChange={(e) => { setFilters((f) => ({ ...f, status: e.target.value })); setPage(1); }}
        >
          <option value="">All Status</option>
          <option value="UNREAD">Unread</option>
          <option value="READ">Read</option>
        </select>
      </div>

      <div className="card !p-0 overflow-hidden">
        <DataTable
          columns={columns}
          data={data?.data || []}
          progressPending={isLoading}
          pagination
          paginationServer
          paginationTotalRows={data?.pagination?.total || 0}
          onChangePage={setPage}
          onChangeRowsPerPage={(n) => { setPerPage(n); setPage(1); }}
          highlightOnHover
          responsive
          dense
        />
      </div>

      <Modal
        isOpen={showForm}
        onClose={() => { setShowForm(false); setEditNote(null); }}
        title={editNote ? 'Edit Notification' : 'Send Notification'}
        size="lg"
      >
        <NotificationForm
          notification={editNote}
          clients={clients}
          filters={permitFilters}
          onSuccess={() => {
            setShowForm(false);
            setEditNote(null);
            queryClient.invalidateQueries(['adminNotifications']);
          }}
        />
      </Modal>
    </div>
  );
}
