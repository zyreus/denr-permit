import { useQuery } from '@tanstack/react-query';
import { dashboardAPI } from '../../services/api';
import { formatDateTime } from '../../utils/helpers';

export default function NotificationsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => dashboardAPI.notifications({ limit: 50 }).then((r) => r.data.data),
  });

  const typeLabels = {
    EXPIRY_30_DAYS: '30 Days Before Expiry',
    EXPIRY_15_DAYS: '15 Days Before Expiry',
    EXPIRY_7_DAYS: '7 Days Before Expiry',
    EXPIRY_3_DAYS: '3 Days Before Expiry',
    EXPIRY_1_DAY: '1 Day Before Expiry',
    EXPIRY_DAY: 'Expiration Day',
    POST_EXPIRY: 'Post-Expiration Reminder',
    RENEWAL: 'Renewal Confirmation',
    GENERAL: 'General Notification',
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm">Email notification history and logs</p>
      </div>

      <div className="card !p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-6 text-center text-gray-400 dark:text-gray-500">Loading...</div>
        ) : !data?.length ? (
          <div className="p-6 text-center text-gray-400 dark:text-gray-500">No notifications yet</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {data.map((n) => (
              <div key={n.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-sm">{typeLabels[n.notificationType] || n.notificationType}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Permit: {n.permit?.permNo} &middot; To: {n.email}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${n.status === 'SENT' ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'}`}>
                      {n.status}
                    </span>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{formatDateTime(n.sentAt)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
