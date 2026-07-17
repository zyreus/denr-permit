import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DataTable from 'react-data-table-component';
import { PlusIcon, ArrowUpTrayIcon, ArrowDownTrayIcon, TrashIcon, FunnelIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { permitAPI } from '../../services/api';
import { formatDate, getStatusBadge, getStatusLabel, downloadBlob } from '../../utils/helpers';
import { useConfirm } from '../../contexts/ConfirmContext';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import Modal from '../../components/ui/Modal';
import PermitForm from '../../components/permits/PermitForm';
import PermitFilters from '../../components/permits/PermitFilters';
import EmailReminderCell from '../../components/permits/EmailReminderCell';
import PermitActions from '../../components/permits/PermitActions';
import SendEmailModal from '../../components/permits/SendEmailModal';
import RenewPermitModal from '../../components/permits/RenewPermitModal';
import PermitViewModal from '../../components/permits/PermitViewModal';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function PermitsPage() {
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [filters, setFilters] = useState({});
  const debouncedSearch = useDebouncedValue(filters.search || '', 500);
  const queryFilters = useMemo(
    () => ({ ...filters, search: debouncedSearch || undefined }),
    [filters, debouncedSearch]
  );
  const [showForm, setShowForm] = useState(false);
  const [editPermit, setEditPermit] = useState(null);
  const [viewPermit, setViewPermit] = useState(null);
  const [renewPermit, setRenewPermit] = useState(null);
  const [emailPermit, setEmailPermit] = useState(null);
  const [sendingId, setSendingId] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    if (location.state?.openImport) {
      setShowImport(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => { setPage(1); }, [queryFilters]);

  const { data, isLoading } = useQuery({
    queryKey: ['permits', page, perPage, queryFilters],
    queryFn: () => permitAPI.getAll({ page, limit: perPage, ...queryFilters }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => permitAPI.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['permits'] }); toast.success('Permit deleted'); },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids) => permitAPI.bulkDelete(ids),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['permits'] }); setSelectedRows([]); toast.success('Permits deleted'); },
  });

  const sendEmailMutation = useMutation({
    mutationFn: (id) => permitAPI.sendEmail(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permits'] });
      queryClient.invalidateQueries({ queryKey: ['notificationLogs'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboard'] });
      setEmailPermit(null);
      setSendingId(null);
      toast.success('Email reminder sent successfully.');
    },
    onError: (err) => {
      setSendingId(null);
      toast.error(err.response?.data?.message || 'Failed to send email');
    },
  });

  const importMutation = useMutation({
    mutationFn: (file) => permitAPI.import(file),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['permits'] });
      setShowImport(false);
      const { imported, skipped, errors } = res.data.data;
      toast.success(`Imported: ${imported}, Skipped: ${skipped}, Errors: ${errors.length}`);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Import failed'),
  });

  const handleExport = async () => {
    try {
      const res = await permitAPI.export(filters);
      downloadBlob(res.data, 'permits.xlsx');
      toast.success('Export downloaded');
    } catch { toast.error('Export failed'); }
  };

  const handleSendEmail = (permit) => setEmailPermit(permit);

  const confirmSendEmail = () => {
    if (!emailPermit) return;
    setSendingId(emailPermit.id);
    sendEmailMutation.mutate(emailPermit.id);
  };

  const columns = [
    { name: 'Permit No', selector: (row) => row.permNo, sortable: true, grow: 1.5 },
    { name: 'Holder', selector: (row) => row.permHoldr, sortable: true },
    { name: 'District', selector: (row) => row.district, sortable: true },
    { name: 'Municipality', selector: (row) => row.muniCity, sortable: true, width: '110px' },
    { name: 'Type', selector: (row) => row.typeLd, sortable: true },
    { name: 'Issued', selector: (row) => formatDate(row.dateIssd), sortable: true, minWidth: '130px', grow: 0.8, wrap: true },
    { name: 'Expires', selector: (row) => formatDate(row.dateExpy), sortable: true, minWidth: '130px', grow: 0.8, wrap: true },
    {
      name: 'Status',
      cell: (row) => <span className={getStatusBadge(row.status)}>{getStatusLabel(row.status)}</span>,
      width: '130px',
    },
    {
      name: 'Email Reminder',
      cell: (row) => (
        <EmailReminderCell
          permit={row}
          onSend={handleSendEmail}
          sending={sendingId === row.id}
        />
      ),
      width: '160px',
    },
    {
      name: 'Actions',
      cell: (row) => (
        <PermitActions
          permit={row}
          onEdit={(p) => { setEditPermit(p); setShowForm(true); }}
          onDelete={async (p) => {
            const ok = await confirm({
              type: 'delete',
              title: 'Delete Permit',
              message: `Are you sure you want to permanently delete permit ${p.permNo}?\n\nThis action cannot be undone.`,
              confirmText: 'Delete',
              cancelText: 'Cancel',
            });
            if (ok) deleteMutation.mutate(p.id);
          }}
          onSendEmail={handleSendEmail}
          onRenew={setRenewPermit}
          onView={setViewPermit}
          sendingEmail={sendingId === row.id}
        />
      ),
      width: '160px',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">Permits</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">Manage land permits and track expiration</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowFilters(!showFilters)} className="btn-secondary text-sm flex items-center gap-1">
            <FunnelIcon className="w-4 h-4" /> Filters
          </button>
          <button onClick={() => setShowImport(true)} className="btn-secondary text-sm flex items-center gap-1">
            <ArrowUpTrayIcon className="w-4 h-4" /> Import
          </button>
          <button onClick={handleExport} className="btn-secondary text-sm flex items-center gap-1">
            <ArrowDownTrayIcon className="w-4 h-4" /> Export
          </button>
          {selectedRows.length > 0 && (
            <button
              onClick={async () => {
                const ok = await confirm({
                  type: 'delete',
                  title: 'Delete Permits',
                  message: `Are you sure you want to permanently delete ${selectedRows.length} selected permit(s)?\n\nThis action cannot be undone.`,
                  confirmText: 'Delete',
                  cancelText: 'Cancel',
                });
                if (ok) bulkDeleteMutation.mutate(selectedRows.map((r) => r.id));
              }}
              className="btn-danger text-sm flex items-center gap-1"
            >
              <TrashIcon className="w-4 h-4" /> Delete ({selectedRows.length})
            </button>
          )}
          <button onClick={() => { setEditPermit(null); setShowForm(true); }} className="btn-primary text-sm flex items-center gap-1">
            <PlusIcon className="w-4 h-4" /> Add Permit
          </button>
        </div>
      </div>

      {showFilters && <PermitFilters filters={filters} onChange={setFilters} />}

      <div className="card !p-0 overflow-hidden">
        {isLoading ? <div className="p-6"><TableSkeleton /></div> : (
          <DataTable
            columns={columns}
            data={data?.data || []}
            pagination
            paginationServer
            paginationTotalRows={data?.pagination?.total || 0}
            onChangePage={setPage}
            onChangeRowsPerPage={(newPerPage) => { setPerPage(newPerPage); setPage(1); }}
            selectableRows
            onSelectedRowsChange={({ selectedRows: rows }) => setSelectedRows(rows)}
            highlightOnHover
            responsive
            dense
          />
        )}
      </div>

      <Modal isOpen={showForm} onClose={() => { setShowForm(false); setEditPermit(null); }} title={editPermit ? 'Edit Permit' : 'Add Permit'} size="2xl">
        <PermitForm
          key={editPermit?.id || 'new'}
          permit={editPermit}
          onSuccess={() => {
            setShowForm(false);
            setEditPermit(null);
            queryClient.invalidateQueries({ queryKey: ['permits'] });
            queryClient.invalidateQueries({ queryKey: ['mapFilter'] });
            queryClient.invalidateQueries({ queryKey: ['photoStats'] });
            queryClient.invalidateQueries({ queryKey: ['adminDashboard'] });
          }}
        />
      </Modal>

      <SendEmailModal
        isOpen={!!emailPermit}
        onClose={() => setEmailPermit(null)}
        permit={emailPermit}
        onConfirm={confirmSendEmail}
        loading={sendEmailMutation.isPending}
      />

      <RenewPermitModal
        isOpen={!!renewPermit}
        onClose={() => setRenewPermit(null)}
        permit={renewPermit}
        onSuccess={() => { setRenewPermit(null); queryClient.invalidateQueries({ queryKey: ['permits'] }); }}
      />

      <PermitViewModal isOpen={!!viewPermit} onClose={() => setViewPermit(null)} permit={viewPermit} />

      <Modal isOpen={showImport} onClose={() => setShowImport(false)} title="Import Permits from Excel">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">Upload an Excel file with columns: REGION, PENRO, DISTRICT, CENRO, MUNI_CITY, PSGC, CAP_DR, DATE_ISSD, DATE_EXPY, PERM_HOLDR, NORTHINGS, EASTINGS, REMARKS, PERM_NO, PROPRIETOR, TYPE_LD</p>
          <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => { if (e.target.files[0]) importMutation.mutate(e.target.files[0]); }} className="input-field" />
        </div>
      </Modal>
    </div>
  );
}
