import {
  PencilSquareIcon, TrashIcon, EnvelopeIcon, ArrowPathIcon, EyeIcon,
} from '@heroicons/react/24/outline';

const iconBtn = 'p-1.5 rounded-lg transition-colors disabled:opacity-50';

export default function PermitActions({ permit, onEdit, onDelete, onSendEmail, onRenew, onView, sendingEmail }) {
  return (
    <div className="flex items-center gap-0.5">
      <button onClick={() => onView(permit)} className={`${iconBtn} text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200`} title="View">
        <EyeIcon className="w-4 h-4" />
      </button>
      <button onClick={() => onEdit(permit)} className={`${iconBtn} text-primary hover:bg-green-50 dark:hover:bg-green-950/40`} title="Edit">
        <PencilSquareIcon className="w-4 h-4" />
      </button>
      <button
        onClick={() => onSendEmail(permit)}
        disabled={sendingEmail || !permit.client?.email}
        className={`${iconBtn} text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40`}
        title={permit.client?.email ? 'Send Email' : 'No client email'}
      >
        <EnvelopeIcon className="w-4 h-4" />
      </button>
      <button onClick={() => onRenew(permit)} className={`${iconBtn} text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40`} title="Renew">
        <ArrowPathIcon className="w-4 h-4" />
      </button>
      <button onClick={() => onDelete(permit)} className={`${iconBtn} text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`} title="Delete">
        <TrashIcon className="w-4 h-4" />
      </button>
    </div>
  );
}
