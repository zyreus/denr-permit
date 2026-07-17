import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  BellIcon, ClockIcon, DocumentTextIcon, ArrowRightIcon,
} from '@heroicons/react/24/outline';
import { dashboardAPI } from '../../services/api';
import { formatDate, getStatusBadge, getStatusLabel, getDaysUntilExpiry } from '../../utils/helpers';
import { CardSkeleton } from '../../components/ui/Skeleton';
import PermitViewModal from '../../components/permits/PermitViewModal';

const typeIconColor = {
  EXPIRATION_REMINDER: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-950/50',
  EXPIRED_PERMIT: 'text-red-600 bg-red-100 dark:bg-red-950/50',
  RENEWAL_APPROVED: 'text-green-600 bg-green-100 dark:bg-green-950/50',
  INSPECTION_UPDATE: 'text-blue-600 bg-blue-100 dark:bg-blue-950/50',
  ANNOUNCEMENT: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-950/50',
  DOCUMENT_REQUEST: 'text-orange-600 bg-orange-100 dark:bg-orange-950/50',
};

export default function ClientDashboard() {
  const [viewPermit, setViewPermit] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['clientDashboard'],
    queryFn: () => dashboardAPI.client().then((r) => r.data.data),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
    );
  }

  const { permits, recentNotifications = [], unreadCount = 0 } = data || {};
  const primaryPermit = permits?.[0];
  const daysLeft = primaryPermit ? getDaysUntilExpiry(primaryPermit.dateExpy) : null;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">My Permits</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">View your land permit information and status</p>
      </motion.div>

      {/* Status countdown + recent notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {primaryPermit && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="card"
          >
            <div className="flex items-center gap-2 mb-4">
              <DocumentTextIcon className="w-5 h-5 text-primary" />
              <h2 className="font-semibold text-gray-900 dark:text-gray-100">Permit Status</h2>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-gray-500">Permit Number</p>
                <p className="font-bold text-lg text-gray-900 dark:text-gray-100">{primaryPermit.permNo}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={getStatusBadge(primaryPermit.status)}>
                  {getStatusLabel(primaryPermit.status)}
                </span>
              </div>
              {daysLeft !== null && (
                <div className={`rounded-xl p-4 ${
                  daysLeft < 0
                    ? 'bg-red-50 dark:bg-red-950/40'
                    : daysLeft <= 30
                      ? 'bg-yellow-50 dark:bg-yellow-950/40'
                      : 'bg-green-50 dark:bg-green-950/40'
                }`}>
                  <div className="flex items-center gap-2 text-xs font-medium opacity-80 mb-1">
                    <ClockIcon className="w-4 h-4" />
                    {daysLeft < 0 ? 'Overdue by' : 'Expires in'}
                  </div>
                  <p className="text-3xl font-bold">
                    {Math.abs(daysLeft)} <span className="text-base font-semibold">Days</span>
                  </p>
                  <p className="text-xs mt-2 opacity-70">Expiration Date · {formatDate(primaryPermit.dateExpy)}</p>
                </div>
              )}
              <button
                type="button"
                className="btn-primary text-sm w-full mt-2"
                onClick={() =>
                  toast('Please visit CENRO – New Corella to process your permit renewal.', {
                    icon: '📄',
                    duration: 5000,
                  })
                }
              >
                Renew Permit
              </button>
            </div>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="card"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BellIcon className="w-5 h-5 text-primary" />
              <h2 className="font-semibold text-gray-900 dark:text-gray-100">Recent Notifications</h2>
              {unreadCount > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-500 text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            <Link to="/client/notifications" className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowRightIcon className="w-3 h-3" />
            </Link>
          </div>
          {!recentNotifications.length ? (
            <p className="text-sm text-gray-400 dark:text-gray-500 py-6 text-center">No notifications yet</p>
          ) : (
            <div className="space-y-2">
              {recentNotifications.map((n) => (
                <Link
                  key={n.id}
                  to="/client/notifications"
                  className={`block rounded-lg p-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60 ${
                    !n.isRead ? 'bg-primary/[0.04]' : ''
                  }`}
                >
                  <div className="flex gap-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${typeIconColor[n.type] || 'bg-gray-100 text-gray-500'}`}>
                      <BellIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm truncate ${!n.isRead ? 'font-semibold' : 'font-medium'} text-gray-800 dark:text-gray-100`}>
                        {n.title}
                      </p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">
                        {n.permit?.permNo || 'General'} · {formatDate(n.createdAt)}
                      </p>
                    </div>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {!permits?.length ? (
        <div className="card text-center py-12">
          <p className="text-gray-400 dark:text-gray-500">No permits assigned to your account</p>
        </div>
      ) : (
        permits.map((permit) => {
          const days = getDaysUntilExpiry(permit.dateExpy);
          return (
            <motion.div key={permit.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{permit.permNo}</h3>
                    <span className={getStatusBadge(permit.status)}>{getStatusLabel(permit.status)}</span>
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">{permit.permHoldr} &middot; {permit.muniCity}</p>
                </div>
                {days !== null && (
                  <div className={`text-center px-4 py-2 rounded-lg ${days < 0 ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300' : days <= 30 ? 'bg-yellow-50 text-yellow-700 dark:bg-yellow-950/50 dark:text-yellow-300' : 'bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300'}`}>
                    <p className="text-2xl font-bold">{days < 0 ? Math.abs(days) : days}</p>
                    <p className="text-xs">{days < 0 ? 'days overdue' : 'days remaining'}</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div><p className="text-gray-500 dark:text-gray-400">Issue Date</p><p className="font-medium">{formatDate(permit.dateIssd)}</p></div>
                <div><p className="text-gray-500 dark:text-gray-400">Expiration</p><p className="font-medium">{formatDate(permit.dateExpy)}</p></div>
                <div><p className="text-gray-500 dark:text-gray-400">District</p><p className="font-medium">{permit.district || 'N/A'}</p></div>
                <div><p className="text-gray-500 dark:text-gray-400">Land Type</p><p className="font-medium">{permit.typeLd || 'N/A'}</p></div>
              </div>

              {permit.renewalHistory?.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                  <h4 className="text-sm font-semibold mb-2">Renewal Timeline</h4>
                  <div className="space-y-2">
                    {permit.renewalHistory.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <span>{formatDate(r.oldExpiration)} → {formatDate(r.newExpiration)}</span>
                        <span>by {r.renewedBy}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => setViewPermit(permit)} className="btn-primary text-sm">
                  View Details
                </button>
              </div>
            </motion.div>
          );
        })
      )}

      <PermitViewModal
        isOpen={!!viewPermit}
        onClose={() => setViewPermit(null)}
        permit={viewPermit}
        clientView
      />
    </div>
  );
}
