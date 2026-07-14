import Modal from '../ui/Modal';
import { formatDate, getStatusBadge, getStatusLabel } from '../../utils/helpers';

export default function PermitViewModal({ isOpen, onClose, permit }) {
  if (!permit) return null;

  const fields = [
    ['Permit Number', permit.permNo],
    ['Permit Holder', permit.permHoldr],
    ['Proprietor', permit.proprietor],
    ['Region', permit.region],
    ['PENRO', permit.penro],
    ['District', permit.district],
    ['CENRO', permit.cenro],
    ['Municipality', permit.muniCity],
    ['Land Type', permit.typeLd],
    ['Issue Date', formatDate(permit.dateIssd)],
    ['Expiration Date', formatDate(permit.dateExpy)],
    ['Client Email', permit.client?.email || 'N/A'],
    ['Northings', permit.northings],
    ['Eastings', permit.eastings],
    ['Remarks', permit.remarks],
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Permit Details" size="lg">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-bold">{permit.permNo}</h3>
          <span className={getStatusBadge(permit.status)}>{getStatusLabel(permit.status)}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          {fields.map(([label, value]) => (
            <div key={label} className="border-b border-gray-50 pb-2">
              <p className="text-gray-500 text-xs">{label}</p>
              <p className="font-medium">{value || 'N/A'}</p>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
