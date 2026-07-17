import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  DocumentTextIcon, CheckCircleIcon, XCircleIcon, ClockIcon,
  PlusIcon, ArrowUpTrayIcon, MapIcon, UserGroupIcon, ChartBarIcon,
  EnvelopeIcon, EyeIcon, PencilSquareIcon,
} from '@heroicons/react/24/outline';
import {
  Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend,
} from 'chart.js';
import { Pie, Bar, Doughnut } from 'react-chartjs-2';
import toast from 'react-hot-toast';
import { dashboardAPI, permitAPI } from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import { CardSkeleton } from '../../components/ui/Skeleton';
import DashboardMapPreview from '../../components/dashboard/DashboardMapPreview';
import PermitViewModal from '../../components/permits/PermitViewModal';
import PermitForm from '../../components/permits/PermitForm';
import SendEmailModal from '../../components/permits/SendEmailModal';
import Modal from '../../components/ui/Modal';
import { formatDate, formatDateTime, getStatusBadge, getStatusLabel } from '../../utils/helpers';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const fadeUp = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
};

const STATUS_CHART_COLORS = {
  ACTIVE: '#2563eb',
  EXPIRING_SOON: '#eab308',
  EXPIRED: '#ef4444',
  RENEWED: '#3b82f6',
  CANCELLED: '#9ca3af',
};

const emailStatusBadge = {
  SENT: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  FAILED: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  PENDING: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [viewPermit, setViewPermit] = useState(null);
  const [editPermit, setEditPermit] = useState(null);
  const [emailPermit, setEmailPermit] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['adminDashboard'],
    queryFn: () => dashboardAPI.admin().then((r) => r.data.data),
  });

  const emailMutation = useMutation({
    mutationFn: () => permitAPI.sendEmail(emailPermit.id),
    onSuccess: () => {
      toast.success('Email reminder sent');
      setEmailPermit(null);
      queryClient.invalidateQueries({ queryKey: ['adminDashboard'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to send email'),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      </div>
    );
  }

  const {
    cards,
    charts,
    recentExpiring = [],
    upcomingExpirations = [],
    recentEmailActivity = [],
    recentActivities = [],
    mapMarkers = [],
  } = data || {};

  const statusChartData = {
    labels: (charts?.permitStatus || []).map((s) => getStatusLabel(s.label)),
    datasets: [{
      data: (charts?.permitStatus || []).map((s) => s.count),
      backgroundColor: (charts?.permitStatus || []).map((s) => STATUS_CHART_COLORS[s.label] || '#2E7D32'),
      borderWidth: 0,
    }],
  };

  const municipalityChartData = {
    labels: (charts?.municipalities || []).map((m) => m.label),
    datasets: [{
      label: 'Permits',
      data: (charts?.municipalities || []).map((m) => m.count),
      backgroundColor: '#2E7D32',
      borderRadius: 6,
    }],
  };

  const landTypeChartData = {
    labels: (charts?.permitTypes || []).map((t) => t.label),
    datasets: [{
      data: (charts?.permitTypes || []).map((t) => t.count),
      backgroundColor: ['#2E7D32', '#1565C0', '#E65100', '#6A1B9A', '#00838F', '#C62828'],
      borderWidth: 0,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['adminDashboard'] });

  return (
    <div className="space-y-6">
      <motion.div {...fadeUp}>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Dashboard Overview</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
          Permit status at a glance — DENR Land Permit Monitoring
        </p>
      </motion.div>

      {/* Row 1 — KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Permits" value={cards.totalPermits} icon={DocumentTextIcon} color="green" />
        <StatCard title="Active Permits" value={cards.activePermits} icon={CheckCircleIcon} color="blue" />
        <StatCard title="Expiring Soon" value={cards.expiringSoon} icon={ClockIcon} color="yellow" />
        <StatCard title="Expired Permits" value={cards.expiredPermits} icon={XCircleIcon} color="red" />
      </div>

      {/* Row 2 — Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <motion.div {...fadeUp} transition={{ delay: 0.05 }} className="card shadow-sm hover:shadow-md transition-shadow">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Permit Status Distribution</h3>
          <div className="h-56">
            <Pie data={statusChartData} options={chartOptions} />
          </div>
        </motion.div>
        <motion.div {...fadeUp} transition={{ delay: 0.1 }} className="card shadow-sm hover:shadow-md transition-shadow">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Permits by Municipality</h3>
          <div className="h-56">
            {(charts?.municipalities || []).length ? (
              <Bar
                data={municipalityChartData}
                options={{
                  ...chartOptions,
                  plugins: { legend: { display: false } },
                  scales: { x: { ticks: { font: { size: 10 } } }, y: { beginAtZero: true, ticks: { precision: 0 } } },
                }}
              />
            ) : (
              <p className="text-sm text-gray-400 flex h-full items-center justify-center">No municipality data</p>
            )}
          </div>
        </motion.div>
        <motion.div {...fadeUp} transition={{ delay: 0.15 }} className="card shadow-sm hover:shadow-md transition-shadow">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Permits by Land Type</h3>
          <div className="h-56">
            {(charts?.permitTypes || []).length ? (
              <Doughnut data={landTypeChartData} options={chartOptions} />
            ) : (
              <p className="text-sm text-gray-400 flex h-full items-center justify-center">No land type data</p>
            )}
          </div>
        </motion.div>
      </div>

      {/* Row 3 — Recent Expiring */}
      <motion.div {...fadeUp} transition={{ delay: 0.2 }} className="card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-gray-100">Recent Expiring Permits</h3>
          <Link to="/admin/permits" className="text-xs text-primary hover:underline">View all</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
                <th className="pb-2 font-medium">Permit Number</th>
                <th className="pb-2 font-medium">Permit Holder</th>
                <th className="pb-2 font-medium">Municipality</th>
                <th className="pb-2 font-medium">Expiration Date</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {recentExpiring.map((p) => (
                <tr key={p.id} className="border-b border-gray-50 dark:border-gray-800/80 hover:bg-gray-50/80 dark:hover:bg-gray-800/40">
                  <td className="py-3 font-medium">{p.permNo}</td>
                  <td className="py-3">{p.permHoldr || '—'}</td>
                  <td className="py-3">{p.muniCity || '—'}</td>
                  <td className="py-3">{formatDate(p.dateExpy)}</td>
                  <td className="py-3">
                    <span className={getStatusBadge(p.status)}>{getStatusLabel(p.status)}</span>
                  </td>
                  <td className="py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        title="View"
                        className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                        onClick={async () => {
                          const res = await permitAPI.getById(p.id);
                          setViewPermit(res.data.data);
                        }}
                      >
                        <EyeIcon className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        title="Edit"
                        className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                        onClick={async () => {
                          const res = await permitAPI.getById(p.id);
                          setEditPermit(res.data.data);
                        }}
                      >
                        <PencilSquareIcon className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        title="Send Email"
                        className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                        onClick={async () => {
                          const res = await permitAPI.getById(p.id);
                          setEmailPermit(res.data.data);
                        }}
                      >
                        <EnvelopeIcon className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!recentExpiring.length && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">No expiring permits</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Row 4 — Quick Actions / Activities / Map */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <motion.div {...fadeUp} transition={{ delay: 0.25 }} className="card shadow-sm hover:shadow-md transition-shadow">
          <h3 className="font-semibold mb-4 text-gray-900 dark:text-gray-100">Quick Actions</h3>
          <div className="grid grid-cols-1 gap-2">
            <button type="button" className="btn-primary text-sm justify-start" onClick={() => setShowAdd(true)}>
              <PlusIcon className="w-4 h-4 mr-2" /> Add Permit
            </button>
            <button type="button" className="btn-secondary text-sm justify-start" onClick={() => navigate('/admin/permits', { state: { openImport: true } })}>
              <ArrowUpTrayIcon className="w-4 h-4 mr-2" /> Import Excel
            </button>
            <Link to="/admin/geo-tracking" className="btn-secondary text-sm justify-start inline-flex items-center">
              <MapIcon className="w-4 h-4 mr-2" /> Geo Tracking
            </Link>
            <Link to="/admin/clients" className="btn-secondary text-sm justify-start inline-flex items-center">
              <UserGroupIcon className="w-4 h-4 mr-2" /> Clients
            </Link>
            <Link to="/admin/reports" className="btn-secondary text-sm justify-start inline-flex items-center">
              <ChartBarIcon className="w-4 h-4 mr-2" /> Reports
            </Link>
          </div>
        </motion.div>

        <motion.div {...fadeUp} transition={{ delay: 0.3 }} className="card shadow-sm hover:shadow-md transition-shadow">
          <h3 className="font-semibold mb-4 text-gray-900 dark:text-gray-100">Recent Activities</h3>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {recentActivities.map((a) => (
              <div key={a.id} className="flex gap-3 text-sm">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-gray-800 dark:text-gray-100">{a.label}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {a.userName} · {formatDateTime(a.createdAt)}
                  </p>
                </div>
              </div>
            ))}
            {!recentActivities.length && (
              <p className="text-sm text-gray-400">No recent activity</p>
            )}
          </div>
        </motion.div>

        <motion.div {...fadeUp} transition={{ delay: 0.35 }} className="card shadow-sm hover:shadow-md transition-shadow">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">GIS Map Preview</h3>
          <DashboardMapPreview markers={mapMarkers} />
        </motion.div>
      </div>

      {/* Notifications — Upcoming + Latest Emails (max 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div {...fadeUp} transition={{ delay: 0.4 }} className="card shadow-sm">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Upcoming Expirations</h3>
          <div className="space-y-2">
            {(upcomingExpirations.length ? upcomingExpirations : recentExpiring.slice(0, 5)).slice(0, 5).map((p) => (
              <div key={p.id} className="flex justify-between items-center py-2 border-b border-gray-50 dark:border-gray-800 text-sm">
                <div>
                  <p className="font-medium">{p.permNo}</p>
                  <p className="text-xs text-gray-500">{p.permHoldr}</p>
                </div>
                <div className="text-right">
                  <span className={getStatusBadge(p.status)}>{getStatusLabel(p.status)}</span>
                  <p className="text-xs text-gray-400 mt-1">{formatDate(p.dateExpy)}</p>
                </div>
              </div>
            ))}
            {!(upcomingExpirations.length || recentExpiring.length) && (
              <p className="text-sm text-gray-400">No upcoming expirations</p>
            )}
          </div>
        </motion.div>

        <motion.div {...fadeUp} transition={{ delay: 0.45 }} className="card shadow-sm">
          <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Latest Email Notifications</h3>
          <div className="space-y-2">
            {recentEmailActivity.slice(0, 5).map((log) => (
              <div key={log.id} className="flex justify-between items-start py-2 border-b border-gray-50 dark:border-gray-800 gap-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium truncate">{log.permit?.permNo || 'N/A'}</p>
                  <p className="text-xs text-gray-500 truncate">{log.subject || log.email}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${emailStatusBadge[log.status] || ''}`}>{log.status}</span>
                  <p className="text-xs text-gray-400 mt-1">{formatDateTime(log.sentAt)}</p>
                </div>
              </div>
            ))}
            {!recentEmailActivity.length && (
              <p className="text-sm text-gray-400">No email notifications yet</p>
            )}
          </div>
        </motion.div>
      </div>

      <PermitViewModal
        isOpen={!!viewPermit}
        onClose={() => setViewPermit(null)}
        permit={viewPermit}
      />

      <Modal isOpen={showAdd || !!editPermit} onClose={() => { setShowAdd(false); setEditPermit(null); }} title={editPermit ? 'Edit Permit' : 'Add Permit'} size="2xl">
        <PermitForm
          key={editPermit?.id || 'new-dash'}
          permit={editPermit}
          onSuccess={() => {
            setShowAdd(false);
            setEditPermit(null);
            refresh();
          }}
        />
      </Modal>

      <SendEmailModal
        isOpen={!!emailPermit}
        onClose={() => setEmailPermit(null)}
        permit={emailPermit}
        loading={emailMutation.isPending}
        onConfirm={() => emailMutation.mutate()}
      />
    </div>
  );
}
