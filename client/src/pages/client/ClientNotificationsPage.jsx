import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  BellIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClipboardDocumentCheckIcon,
  MegaphoneIcon,
  DocumentTextIcon,
  InformationCircleIcon,
  CheckIcon,
  TrashIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { clientNotificationAPI } from '../../services/api';
import { formatDate, formatDateTime, getStatusBadge, getStatusLabel } from '../../utils/helpers';
import Modal from '../../components/ui/Modal';
import PermitViewModal from '../../components/permits/PermitViewModal';
import { useConfirm } from '../../contexts/ConfirmContext';

const TYPE_META = {
  EXPIRATION_REMINDER: {
    label: 'Expiration Reminder',
    icon: ClockIcon,
    color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/50 dark:text-yellow-300',
  },
  EXPIRED_PERMIT: {
    label: 'Expired Permit',
    icon: ExclamationTriangleIcon,
    color: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  },
  RENEWAL_APPROVED: {
    label: 'Renewal Approved',
    icon: CheckCircleIcon,
    color: 'bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300',
  },
  RENEWAL_REJECTED: {
    label: 'Renewal Rejected',
    icon: ExclamationTriangleIcon,
    color: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  },
  INSPECTION_UPDATE: {
    label: 'Inspection Update',
    icon: ClipboardDocumentCheckIcon,
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  },
  ANNOUNCEMENT: {
    label: 'Announcement',
    icon: MegaphoneIcon,
    color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
  DOCUMENT_REQUEST: {
    label: 'Document Request',
    icon: DocumentTextIcon,
    color: 'bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300',
  },
  SYSTEM: {
    label: 'System Notification',
    icon: InformationCircleIcon,
    color: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  },
};

export default function ClientNotificationsPage() {
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const [selected, setSelected] = useState(null);
  const [viewPermit, setViewPermit] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['clientNotifications'],
    queryFn: () => clientNotificationAPI.list().then((r) => r.data.data),
  });

  const invalidate = () => {
    queryClient.invalidateQueries(['clientNotifications']);
    queryClient.invalidateQueries(['notificationUnread']);
    queryClient.invalidateQueries(['clientDashboard']);
  };

  const markRead = useMutation({
    mutationFn: (id) => clientNotificationAPI.markRead(id),
    onSuccess: invalidate,
  });

  const markAll = useMutation({
    mutationFn: () => clientNotificationAPI.markAllRead(),
    onSuccess: () => {
      toast.success('All marked as read');
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (id) => clientNotificationAPI.remove(id),
    onSuccess: () => {
      toast.success('Notification deleted');
      setSelected(null);
      invalidate();
    },
  });

  const openNotification = async (note) => {
    setSelected(note);
    if (!note.isRead) {
      try {
        await markRead.mutateAsync(note.id);
      } catch { /* ignore */ }
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      type: 'danger',
      title: 'Delete Notification',
      message: 'Remove this notification from your list?',
      confirmText: 'Delete',
    });
    if (ok) remove.mutate(id);
  };

  const items = data?.items || [];
  const unreadCount = data?.unreadCount || 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <BellIcon className="w-7 h-7 text-primary" />
            Notifications
            {unreadCount > 0 && (
              <span className="text-sm font-semibold px-2.5 py-0.5 rounded-full bg-red-500 text-white">
                {unreadCount}
              </span>
            )}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Expiration reminders, renewals, announcements, and inspection updates
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
            className="btn-secondary text-sm flex items-center gap-1.5"
          >
            <CheckIcon className="w-4 h-4" />
            Mark All as Read
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="card text-center py-12 text-gray-400">Loading...</div>
      ) : !items.length ? (
        <div className="card text-center py-12">
          <BellIcon className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-400 dark:text-gray-500">No notifications yet</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {items.map((note) => {
            const meta = TYPE_META[note.type] || TYPE_META.SYSTEM;
            const Icon = meta.icon;
            return (
              <motion.button
                key={note.id}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => openNotification(note)}
                className={`card text-left w-full transition-all hover:shadow-md hover:-translate-y-0.5 border ${
                  !note.isRead
                    ? 'border-primary/30 bg-primary/[0.03] dark:bg-primary/5'
                    : 'border-transparent'
                }`}
              >
                <div className="flex gap-3">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${meta.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className={`font-semibold text-sm truncate ${!note.isRead ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-200'}`}>
                            {note.title}
                          </h3>
                          {!note.isRead && (
                            <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{meta.label}</p>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${
                        note.isRead
                          ? 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                          : 'bg-primary/10 text-primary'
                      }`}>
                        {note.isRead ? 'Read' : 'Unread'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 line-clamp-2 whitespace-pre-line">
                      {note.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-gray-400 dark:text-gray-500">
                      {note.permit?.permNo && <span>Permit {note.permit.permNo}</span>}
                      <span>{formatDateTime(note.createdAt)}</span>
                    </div>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Notification'}
        size="lg"
      >
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line leading-relaxed">
              {selected.message}
            </p>

            {selected.permit && (
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 p-4 space-y-2 text-sm">
                <h4 className="font-semibold text-gray-900 dark:text-gray-100">Permit Information</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-gray-500">Permit Number</p>
                    <p className="font-medium">{selected.permit.permNo}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Status</p>
                    <span className={getStatusBadge(selected.permit.status)}>
                      {getStatusLabel(selected.permit.status)}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Issue Date</p>
                    <p className="font-medium">{formatDate(selected.permit.dateIssd)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Expiration Date</p>
                    <p className="font-medium">{formatDate(selected.permit.dateExpy)}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              {selected.permit && (
                <button
                  type="button"
                  className="btn-primary text-sm flex items-center gap-1"
                  onClick={() => {
                    setViewPermit(selected.permit);
                    setSelected(null);
                  }}
                >
                  <EyeIcon className="w-4 h-4" />
                  View Permit
                </button>
              )}
              {(selected.type === 'EXPIRATION_REMINDER' || selected.type === 'EXPIRED_PERMIT') && (
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => toast(
                    'Please visit CENRO – New Corella to process your renewal.',
                    { icon: '📄', duration: 5000 }
                  )}
                >
                  Renew Permit
                </button>
              )}
              <button
                type="button"
                className="btn-secondary text-sm text-red-600 dark:text-red-400 flex items-center gap-1"
                onClick={() => handleDelete(selected.id)}
              >
                <TrashIcon className="w-4 h-4" />
                Delete
              </button>
              <button type="button" className="btn-secondary text-sm ml-auto" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <PermitViewModal
        isOpen={!!viewPermit}
        onClose={() => setViewPermit(null)}
        permit={viewPermit}
        clientView
      />
    </div>
  );
}
