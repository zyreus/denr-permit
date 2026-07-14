import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { permitAPI } from '../../services/api';
import { formatDate, getStatusLabel } from '../../utils/helpers';

export default function VerifyPermit() {
  const { permNo } = useParams();

  const { data: permit, isLoading, error } = useQuery({
    queryKey: ['verify', permNo],
    queryFn: () => permitAPI.verify(permNo).then((r) => r.data.data),
    retry: false,
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-dark to-primary flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
        <div className="bg-primary p-6 text-white text-center">
          <img
            src="/denr-logo.png"
            alt="DENR"
            className="w-16 h-16 object-contain mx-auto mb-3"
          />
          <h1 className="text-xl font-bold">DENR Permit Verification</h1>
          <p className="text-white/80 text-sm mt-1">Republic of the Philippines</p>
        </div>

        <div className="p-6">
          {isLoading && <p className="text-center text-gray-400">Verifying permit...</p>}

          {error && (
            <div className="text-center">
              <XCircleIcon className="w-16 h-16 text-red-500 mx-auto mb-3" />
              <p className="text-red-600 font-semibold">Permit Not Found</p>
              <p className="text-gray-500 text-sm mt-1">Permit number "{permNo}" could not be verified.</p>
            </div>
          )}

          {permit && (
            <div>
              <div className="text-center mb-6">
                <CheckCircleIcon className={`w-16 h-16 mx-auto mb-3 ${permit.status === 'EXPIRED' ? 'text-red-500' : 'text-green-500'}`} />
                <p className="font-bold text-lg">{permit.permNo}</p>
                <p className={`text-sm font-medium mt-1 ${permit.status === 'EXPIRED' ? 'text-red-600' : permit.status === 'EXPIRING_SOON' ? 'text-yellow-600' : 'text-green-600'}`}>
                  {getStatusLabel(permit.status)}
                </p>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Holder</span><span className="font-medium">{permit.permHoldr}</span></div>
                <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Proprietor</span><span className="font-medium">{permit.proprietor}</span></div>
                <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">District</span><span className="font-medium">{permit.district}</span></div>
                <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Municipality</span><span className="font-medium">{permit.muniCity}</span></div>
                <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Land Type</span><span className="font-medium">{permit.typeLd}</span></div>
                <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Issued</span><span className="font-medium">{formatDate(permit.dateIssd)}</span></div>
                <div className="flex justify-between py-2"><span className="text-gray-500">Expires</span><span className="font-medium">{formatDate(permit.dateExpy)}</span></div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
