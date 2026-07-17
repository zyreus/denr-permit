import Modal from '../ui/Modal';

export default function SendEmailModal({ isOpen, onClose, permit, onConfirm, loading }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Send Email Reminder" size="sm">
      <div className="space-y-4">
        <p className="text-gray-600 dark:text-gray-300 text-sm">
          Send an expiration reminder to this permit holder?
        </p>
        {permit && (
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 text-sm space-y-1">
            <p><span className="text-gray-500 dark:text-gray-400">Permit:</span> <strong>{permit.permNo}</strong></p>
            <p><span className="text-gray-500 dark:text-gray-400">Holder:</span> {permit.permHoldr || 'N/A'}</p>
            <p><span className="text-gray-500 dark:text-gray-400">Email:</span> {permit.client?.email || 'No email'}</p>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} disabled={loading} className="btn-secondary">Cancel</button>
          <button onClick={onConfirm} disabled={loading || !permit?.client?.email} className="btn-primary">
            {loading ? 'Sending...' : 'Send Email'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
