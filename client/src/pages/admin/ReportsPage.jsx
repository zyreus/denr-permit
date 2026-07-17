import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { reportAPI } from '../../services/api';
import { formatCurrency, formatDate, getStatusBadge, getStatusLabel, downloadBlob } from '../../utils/helpers';
import DataTable from 'react-data-table-component';

const reportTypes = [
  { key: 'permits', label: 'Permit Report', endpoint: () => reportAPI.permits() },
  { key: 'expired', label: 'Expired Permits', endpoint: () => reportAPI.expired() },
  { key: 'expiring', label: 'Expiring Permits', endpoint: () => reportAPI.expiring({ days: 30 }) },
  { key: 'collections', label: 'Collection Report', endpoint: () => reportAPI.collections() },
  { key: 'districts', label: 'District Report', endpoint: () => reportAPI.districts() },
  { key: 'municipalities', label: 'Municipality Report', endpoint: () => reportAPI.municipalities() },
];

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState('permits');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const current = reportTypes.find((r) => r.key === activeReport);

  const { data, isLoading } = useQuery({
    queryKey: ['report', activeReport, dateFrom, dateTo],
    queryFn: () => {
      const params = {};
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      if (activeReport === 'permits') return reportAPI.permits(params).then((r) => r.data.data);
      if (activeReport === 'expired') return reportAPI.expired().then((r) => r.data.data);
      if (activeReport === 'expiring') return reportAPI.expiring({ days: 30 }).then((r) => r.data.data);
      if (activeReport === 'collections') return reportAPI.collections(params).then((r) => r.data.data);
      if (activeReport === 'districts') return reportAPI.districts().then((r) => r.data.data);
      if (activeReport === 'municipalities') return reportAPI.municipalities().then((r) => r.data.data);
      return [];
    },
  });

  const handleExport = async () => {
    try {
      const params = {};
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      const exportable = ['permits', 'expired', 'expiring', 'collections'];
      if (exportable.includes(activeReport)) {
        const res = await reportAPI.export(activeReport, params);
        downloadBlob(res.data, `${activeReport}-report.xlsx`);
        toast.success('Report exported');
      }
    } catch { toast.error('Export failed'); }
  };

  const getColumns = () => {
    if (activeReport === 'districts') return [
      { name: 'District', selector: (r) => r.district },
      { name: 'Total', selector: (r) => r.total },
      { name: 'Active', selector: (r) => r.active },
      { name: 'Expired', selector: (r) => r.expired },
      { name: 'Expiring Soon', selector: (r) => r.expiringSoon },
    ];
    if (activeReport === 'municipalities') return [
      { name: 'Municipality', selector: (r) => r.municipality },
      { name: 'District', selector: (r) => r.district },
      { name: 'Count', selector: (r) => r.count },
    ];
    if (activeReport === 'collections') {
      const items = data?.collections || data || [];
      return [
        { name: 'OR No', selector: (r) => r.orNumber },
        { name: 'Permit', selector: (r) => r.permit?.permNo },
        { name: 'Amount', selector: (r) => formatCurrency(r.amount) },
        { name: 'Date', selector: (r) => formatDate(r.collectionDate) },
      ];
    }
    return [
      { name: 'Permit No', selector: (r) => r.permNo },
      { name: 'Holder', selector: (r) => r.permHoldr },
      { name: 'District', selector: (r) => r.district },
      { name: 'Expires', selector: (r) => formatDate(r.dateExpy) },
      { name: 'Status', cell: (r) => <span className={getStatusBadge(r.status)}>{getStatusLabel(r.status)}</span> },
    ];
  };

  const tableData = activeReport === 'collections' ? (data?.collections || []) : (Array.isArray(data) ? data : []);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">Generate and export system reports</p>
        </div>
        <button onClick={handleExport} className="btn-secondary text-sm flex items-center gap-1">
          <ArrowDownTrayIcon className="w-4 h-4" /> Export Excel
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {reportTypes.map((r) => (
          <button key={r.key} onClick={() => setActiveReport(r.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeReport === r.key ? 'bg-primary text-white' : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
            {r.label}
          </button>
        ))}
      </div>

      {['permits', 'collections'].includes(activeReport) && (
        <div className="card flex gap-4 items-end">
          <div><label className="label">From</label><input type="date" className="input-field" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></div>
          <div><label className="label">To</label><input type="date" className="input-field" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></div>
        </div>
      )}

      {activeReport === 'collections' && data?.total !== undefined && (
        <div className="card">
          <p className="text-sm text-gray-500">Total: <span className="font-bold text-primary">{formatCurrency(data.total)}</span> ({data.count} transactions)</p>
        </div>
      )}

      <div className="card !p-0 overflow-hidden">
        <DataTable columns={getColumns()} data={tableData} progressPending={isLoading} highlightOnHover responsive dense pagination />
      </div>
    </div>
  );
}
