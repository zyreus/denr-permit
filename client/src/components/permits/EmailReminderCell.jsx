import { EnvelopeIcon } from '@heroicons/react/24/outline';

const emailBadgeStyles = {
  sent: 'bg-green-100 text-green-700',
  not_sent: 'bg-gray-100 text-gray-600',
  needs_reminder: 'bg-orange-100 text-orange-700',
};

const emailBadgeLabels = {
  sent: 'Sent',
  not_sent: 'Not Sent',
  needs_reminder: 'Needs Reminder',
};

const buttonConfig = {
  ACTIVE: {
    label: 'Send Reminder',
    className: 'bg-green-600 hover:bg-green-700 text-white',
  },
  EXPIRING_SOON: {
    label: 'Send Email',
    className: 'bg-orange-500 hover:bg-orange-600 text-white ring-2 ring-orange-300',
  },
  EXPIRED: {
    label: 'Notify Renewal',
    className: 'bg-red-600 hover:bg-red-700 text-white',
  },
};

export default function EmailReminderCell({ permit, onSend, sending }) {
  const config = buttonConfig[permit.status] || buttonConfig.ACTIVE;
  const badgeStatus = permit.emailReminderStatus || 'not_sent';
  const hasEmail = !!permit.client?.email;

  return (
    <div className="flex flex-col gap-1.5 items-start min-w-[140px]">
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${emailBadgeStyles[badgeStatus]}`}>
        {emailBadgeLabels[badgeStatus]}
      </span>
      <button
        onClick={() => onSend(permit)}
        disabled={sending || !hasEmail}
        title={hasEmail ? config.label : 'Assign a client with email first'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${config.className}`}
      >
        <EnvelopeIcon className="w-3.5 h-3.5" />
        {sending ? 'Sending...' : config.label}
      </button>
    </div>
  );
}
