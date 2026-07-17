import { useQuery } from '@tanstack/react-query';
import { dashboardAPI } from '../../services/api';
import { formatDateTime } from '../../utils/helpers';
import DataTable from 'react-data-table-component';

export default function AuditLogsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['auditLogs'],
    queryFn: () => dashboardAPI.auditLogs({ limit: 50 }).then((r) => r.data.data),
  });

  const columns = [
    { name: 'Action', selector: (r) => r.action?.replace(/_/g, ' '), grow: 1.5 },
    { name: 'User', selector: (r) => r.user?.fullname || r.client?.fullname || 'System' },
    { name: 'Details', selector: (r) => r.details ? JSON.parse(r.details)?.permNo || r.entityType : '-', grow: 2 },
    { name: 'IP', selector: (r) => r.ipAddress || '-' },
    { name: 'Date', selector: (r) => formatDateTime(r.createdAt) },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Audit Logs</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm">System activity and security audit trail</p>
      </div>
      <div className="card !p-0 overflow-hidden">
        <DataTable columns={columns} data={data?.logs || []} progressPending={isLoading} highlightOnHover pagination />
      </div>
    </div>
  );
}
