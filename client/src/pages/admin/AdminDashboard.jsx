import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  DocumentTextIcon, CheckCircleIcon, XCircleIcon, ClockIcon,
  BanknotesIcon, CurrencyDollarIcon, EnvelopeIcon, ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import { dashboardAPI } from '../../services/api';
import StatCard from '../../components/ui/StatCard';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/helpers';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const emailStatusBadge = {
  SENT: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
  PENDING: 'bg-yellow-100 text-yellow-700',
};

export default function AdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['adminDashboard'],
    queryFn: () => dashboardAPI.admin().then((r) => r.data.data),
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 12 }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
    );
  }

  const { cards, charts, recentExpired, recentCollections, recentEmailActivity } = data;

  const statusChartData = {
    labels: charts.permitStatus.map((s) => s.label.replace('_', ' ')),
    datasets: [{ data: charts.permitStatus.map((s) => s.count), backgroundColor: ['#4CAF50', '#FFC107', '#F44336'] }],
  };

  const monthlyChartData = {
    labels: charts.monthlyCollections.map((m) => m.month),
    datasets: [{ label: 'Collections (₱)', data: charts.monthlyCollections.map((m) => m.amount), backgroundColor: '#2E7D32' }],
  };

  const typeChartData = {
    labels: charts.permitTypes.map((t) => t.label),
    datasets: [{ data: charts.permitTypes.map((t) => t.count), backgroundColor: ['#2E7D32', '#1565C0', '#E65100', '#6A1B9A', '#00838F'] }],
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard Overview</h1>
        <p className="text-gray-500 text-sm mt-1">Monitor permits, collections, and email notifications</p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Permits" value={cards.totalPermits} icon={DocumentTextIcon} color="green" />
        <StatCard title="Active Permits" value={cards.activePermits} icon={CheckCircleIcon} color="blue" />
        <StatCard title="Expired Permits" value={cards.expiredPermits} icon={XCircleIcon} color="red" />
        <StatCard title="Expiring Soon" value={cards.expiringSoon} icon={ClockIcon} color="yellow" />
        <StatCard title="Emails Sent Today" value={cards.emailsSentToday ?? 0} icon={EnvelopeIcon} color="green" />
        <StatCard title="Pending Reminders" value={cards.pendingReminders ?? 0} icon={ExclamationTriangleIcon} color="yellow" />
        <StatCard title="Failed Emails" value={cards.failedEmails ?? 0} icon={XCircleIcon} color="red" />
        <StatCard title="Expiring This Week" value={cards.expiringThisWeek ?? 0} icon={ClockIcon} color="indigo" />
        <StatCard title="Today's Collections" value={formatCurrency(cards.todayCollections.amount)} icon={BanknotesIcon} color="purple" subtitle={`${cards.todayCollections.count} transactions`} />
        <StatCard title="Monthly Collections" value={formatCurrency(cards.monthlyCollections.amount)} icon={BanknotesIcon} color="indigo" subtitle={`${cards.monthlyCollections.count} transactions`} />
        <StatCard title="Total Revenue" value={formatCurrency(cards.totalRevenue)} icon={CurrencyDollarIcon} color="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">Permit Status</h3>
          <Doughnut data={statusChartData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }} />
        </div>
        <div className="card">
          <h3 className="font-semibold mb-4">Permit Types</h3>
          <Doughnut data={typeChartData} options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }} />
        </div>
        <div className="card lg:col-span-1">
          <h3 className="font-semibold mb-4">District Statistics</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {charts.districtStats.map((d) => (
              <div key={d.label} className="flex justify-between items-center py-2 border-b border-gray-50">
                <span className="text-sm text-gray-600">{d.label}</span>
                <span className="font-semibold text-primary">{d.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold mb-4">Monthly Collections</h3>
        <Bar data={monthlyChartData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">Recent Expired Permits</h3>
          <div className="space-y-3">
            {recentExpired?.map((p) => (
              <div key={p.id} className="flex justify-between items-center py-2 border-b border-gray-50">
                <div>
                  <p className="text-sm font-medium">{p.permNo}</p>
                  <p className="text-xs text-gray-500">{p.permHoldr}</p>
                </div>
                <span className="text-xs text-red-600">{formatDate(p.dateExpy)}</span>
              </div>
            ))}
            {!recentExpired?.length && <p className="text-sm text-gray-400">No expired permits</p>}
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4">Recent Email Activity</h3>
          <div className="space-y-3">
            {recentEmailActivity?.map((log) => (
              <div key={log.id} className="flex justify-between items-start py-2 border-b border-gray-50 gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{log.permit?.permNo || 'N/A'}</p>
                  <p className="text-xs text-gray-500 truncate">{log.email}</p>
                  <p className="text-xs text-gray-400 truncate">{log.subject}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${emailStatusBadge[log.status]}`}>{log.status}</span>
                  <p className="text-xs text-gray-400 mt-1">{formatDateTime(log.sentAt)}</p>
                </div>
              </div>
            ))}
            {!recentEmailActivity?.length && <p className="text-sm text-gray-400">No email activity yet</p>}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold mb-4">Recent Collections</h3>
        <div className="space-y-3">
          {recentCollections?.map((c) => (
            <div key={c.id} className="flex justify-between items-center py-2 border-b border-gray-50">
              <div>
                <p className="text-sm font-medium">{c.permit?.permNo}</p>
                <p className="text-xs text-gray-500">{c.orNumber}</p>
              </div>
              <span className="text-sm font-semibold text-primary">{formatCurrency(c.amount)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
