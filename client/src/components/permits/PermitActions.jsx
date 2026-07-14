import {
  PencilSquareIcon, TrashIcon, EnvelopeIcon, ArrowPathIcon, EyeIcon,
} from '@heroicons/react/24/outline';

const iconBtn = 'p-1.5 rounded-lg transition-colors disabled:opacity-50';

export default function PermitActions({ permit, onEdit, onDelete, onSendEmail, onRenew, onView, sendingEmail }) {
  return (
    <div className="flex items-center gap-0.5">
      <button onClick={() => onView(permit)} className={`${iconBtn} text-gray-500 hover:bg-gray-100 hover:text-gray-700`} title="View">
        <EyeIcon className="w-4 h-4" />
      </button>
      <button onClick={() => onEdit(permit)} className={`${iconBtn} text-primary hover:bg-green-50`} title="Edit">
        <PencilSquareIcon className="w-4 h-4" />
      </button>
      <button
        onClick={() => onSendEmail(permit)}
        disabled={sendingEmail || !permit.client?.email}
        className={`${iconBtn} text-blue-600 hover:bg-blue-50`}
        title={permit.client?.email ? 'Send Email' : 'No client email'}
      >
        <EnvelopeIcon className="w-4 h-4" />
      </button>
      <button onClick={() => onRenew(permit)} className={`${iconBtn} text-orange-600 hover:bg-orange-50`} title="Renew">
        <ArrowPathIcon className="w-4 h-4" />
      </button>
      <button onClick={() => onDelete(permit)} className={`${iconBtn} text-red-600 hover:bg-red-50`} title="Delete">
        <TrashIcon className="w-4 h-4" />
      </button>
    </div>
  );
}
