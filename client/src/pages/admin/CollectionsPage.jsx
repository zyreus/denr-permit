import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { PlusIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import toast from 'react-hot-toast';
import { collectionAPI } from '../../services/api';
import { formatCurrency, formatDate, downloadBlob } from '../../utils/helpers';
import { useConfirm } from '../../contexts/ConfirmContext';
import Modal from '../../components/ui/Modal';
import CollectionForm from '../../components/collections/CollectionForm';
import StatCard from '../../components/ui/StatCard';
import { BanknotesIcon } from '@heroicons/react/24/outline';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function CollectionsPage() {
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['collections', page, perPage],
    queryFn: () => collectionAPI.getAll({ page, limit: perPage }).then((r) => r.data),
  });

  const { data: stats } = useQuery({
    queryKey: ['collectionStats'],
    queryFn: () => collectionAPI.stats().then((r) => r.data.data),
  });

  const { data: chartData } = useQuery({
    queryKey: ['collectionChart'],
    queryFn: () => collectionAPI.chart().then((r) => r.data.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => collectionAPI.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['collections']); queryClient.invalidateQueries(['collectionStats']); toast.success('Deleted'); },
  });

  const handleExport = async () => {
    try {
      const res = await collectionAPI.export();
      downloadBlob(res.data, 'collections.xlsx');
      toast.success('Export downloaded');
    } catch { toast.error('Export failed'); }
  };

  const columns = [
    { name: 'OR Number', selector: (row) => row.orNumber, sortable: true },
    { name: 'Permit No', selector: (row) => row.permit?.permNo, sortable: true },
    { name: 'Holder', selector: (row) => row.permit?.permHoldr },
    { name: 'Amount', selector: (row) => formatCurrency(row.amount), sortable: true },
    { name: 'Date', selector: (row) => formatDate(row.collectionDate), sortable: true },
    { name: 'Collector', selector: (row) => row.collector },
    {
      name: 'Actions', cell: (row) => (
        <div className="flex gap-1">
          <button onClick={() => { setEditItem(row); setShowForm(true); }} className="text-primary text-xs hover:underline">Edit</button>
          <button
            onClick={async () => {
              const ok = await confirm({
                type: 'delete',
                title: 'Delete Collection',
                message: `Are you sure you want to permanently delete OR ${row.orNumber}?\n\nThis action cannot be undone.`,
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
      ), width: '120px',
    },
  ];

  const barData = {
    labels: chartData?.map((d) => d.month) || [],
    datasets: [{ label: 'Revenue (₱)', data: chartData?.map((d) => d.amount) || [], backgroundColor: '#2E7D32' }],
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Collections</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">Track permit fee collections and revenue</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExport} className="btn-secondary text-sm flex items-center gap-1">
            <ArrowDownTrayIcon className="w-4 h-4" /> Export
          </button>
          <button onClick={() => { setEditItem(null); setShowForm(true); }} className="btn-primary text-sm flex items-center gap-1">
            <PlusIcon className="w-4 h-4" /> Add Collection
          </button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Today" value={formatCurrency(stats.today.amount)} icon={BanknotesIcon} color="green" subtitle={`${stats.today.count} transactions`} />
          <StatCard title="This Month" value={formatCurrency(stats.monthly.amount)} icon={BanknotesIcon} color="blue" subtitle={`${stats.monthly.count} transactions`} />
          <StatCard title="This Year" value={formatCurrency(stats.annual.amount)} icon={BanknotesIcon} color="purple" subtitle={`${stats.annual.count} transactions`} />
          <StatCard title="Total Revenue" value={formatCurrency(stats.totalRevenue)} icon={BanknotesIcon} color="indigo" />
        </div>
      )}

      <div className="card">
        <h3 className="font-semibold mb-4">Monthly Revenue</h3>
        <Bar data={barData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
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

      <Modal isOpen={showForm} onClose={() => { setShowForm(false); setEditItem(null); }} title={editItem ? 'Edit Collection' : 'Add Collection'}>
        <CollectionForm
          collection={editItem}
          onSuccess={() => {
            setShowForm(false); setEditItem(null);
            queryClient.invalidateQueries(['collections']);
            queryClient.invalidateQueries(['collectionStats']);
            queryClient.invalidateQueries(['collectionChart']);
          }}
        />
      </Modal>
    </div>
  );
}
