import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../../services/api';
import { formatDate, getStatusBadge, getStatusLabel, getDaysUntilExpiry } from '../../utils/helpers';
import { CardSkeleton } from '../../components/ui/Skeleton';

export default function ClientDashboard() {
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

  const { permits } = data;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <h1 className="text-2xl font-bold text-gray-900">My Permits</h1>
        <p className="text-gray-500 text-sm mt-1">View your land permit information and status</p>
      </motion.div>

      {!permits?.length ? (
        <div className="card text-center py-12">
          <p className="text-gray-400">No permits assigned to your account</p>
        </div>
      ) : (
        permits.map((permit) => {
          const daysLeft = getDaysUntilExpiry(permit.dateExpy);
          return (
            <motion.div key={permit.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-bold text-gray-900">{permit.permNo}</h3>
                    <span className={getStatusBadge(permit.status)}>{getStatusLabel(permit.status)}</span>
                  </div>
                  <p className="text-gray-500 text-sm mt-1">{permit.permHoldr} &middot; {permit.muniCity}</p>
                </div>
                {daysLeft !== null && (
                  <div className={`text-center px-4 py-2 rounded-lg ${daysLeft < 0 ? 'bg-red-50 text-red-700' : daysLeft <= 30 ? 'bg-yellow-50 text-yellow-700' : 'bg-green-50 text-green-700'}`}>
                    <p className="text-2xl font-bold">{daysLeft < 0 ? Math.abs(daysLeft) : daysLeft}</p>
                    <p className="text-xs">{daysLeft < 0 ? 'days overdue' : 'days remaining'}</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div><p className="text-gray-500">Issue Date</p><p className="font-medium">{formatDate(permit.dateIssd)}</p></div>
                <div><p className="text-gray-500">Expiration</p><p className="font-medium">{formatDate(permit.dateExpy)}</p></div>
                <div><p className="text-gray-500">District</p><p className="font-medium">{permit.district || 'N/A'}</p></div>
                <div><p className="text-gray-500">Land Type</p><p className="font-medium">{permit.typeLd || 'N/A'}</p></div>
              </div>

              {permit.renewalHistory?.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <h4 className="text-sm font-semibold mb-2">Renewal Timeline</h4>
                  <div className="space-y-2">
                    {permit.renewalHistory.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 text-xs text-gray-500">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <span>{formatDate(r.oldExpiration)} → {formatDate(r.newExpiration)}</span>
                        <span>by {r.renewedBy}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex gap-2">
                <Link to={`/client/permits/${permit.id}`} className="btn-primary text-sm">View Details</Link>
              </div>
            </motion.div>
          );
        })
      )}
    </div>
  );
}
