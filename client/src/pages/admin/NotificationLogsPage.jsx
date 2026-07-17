import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { notificationAPI } from '../../services/api';
import { formatDateTime } from '../../utils/helpers';
import useDebouncedValue from '../../hooks/useDebouncedValue';

const statusBadge = {
  SENT: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
  PENDING: 'bg-yellow-100 text-yellow-700',
};

export default function NotificationLogsPage() {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const debouncedSearch = useDebouncedValue(search, 500);

  const { data, isLoading } = useQuery({
    queryKey: ['notificationLogs', page, perPage, debouncedSearch, status],
    queryFn: () => notificationAPI.getLogs({ page, limit: perPage, search: debouncedSearch || undefined, status: status || undefined }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const columns = [
    { name: 'Permit Number', selector: (row) => row.permitNumber, sortable: true, grow: 1.2 },
    { name: 'Permit Holder', selector: (row) => row.permitHolder, sortable: true },
    { name: 'Email', selector: (row) => row.email, grow: 1.5 },
    { name: 'Subject', selector: (row) => row.subject, grow: 1.5 },
    {
      name: 'Status',
      cell: (row) => (
        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${statusBadge[row.status] || 'bg-gray-100'}`}>
          {row.status}
        </span>
      ),
      width: '100px',
    },
    { name: 'Date Sent', selector: (row) => formatDateTime(row.sentAt), width: '160px' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Notification Logs</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm">Track all email reminders sent to permit holders</p>
      </div>

      <div className="card flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input-field pl-9"
            placeholder="Search permit, holder, email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select className="input-field sm:w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          <option value="SENT">Success</option>
          <option value="FAILED">Failed</option>
          <option value="PENDING">Pending</option>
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
    </div>
  );
}
