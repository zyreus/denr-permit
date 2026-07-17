import { useState } from 'react';
import { Tab } from '@headlessui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { formatDate, formatDateTime, getStatusBadge, getStatusLabel, getDaysUntilExpiry, isAdmin } from '../../utils/helpers';
import PermitPhotosPanel from '../geo/PermitPhotosPanel';
import { useAuth } from '../../contexts/AuthContext';
import { permitAPI, dashboardAPI, usersAPI } from '../../services/api';
import { useConfirm } from '../../contexts/ConfirmContext';

function classNames(...classes) {
  return classes.filter(Boolean).join(' ');
}

function InfoGrid({ fields }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
      {fields.map(([label, value]) => (
        <div key={label} className="border-b border-gray-100 dark:border-gray-800 pb-2">
          <p className="text-gray-500 dark:text-gray-400 text-xs">{label}</p>
          <p className="font-medium text-gray-900 dark:text-gray-100">{value || 'N/A'}</p>
        </div>
      ))}
    </div>
  );
}

function NotificationsPanel({ logs }) {
  return (
    <div className="space-y-2 max-h-60 overflow-y-auto">
      {logs?.length > 0 ? logs.map((n) => (
        <div key={n.id} className="flex justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-medium text-gray-700 dark:text-gray-200 truncate">{n.subject || n.notificationType}</p>
            <p className="text-gray-400">{formatDateTime(n.sentAt)}</p>
          </div>
          <span className={`shrink-0 px-2 py-0.5 rounded-full ${
            n.status === 'SENT'
              ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
              : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
          }`}>
            {n.status}
          </span>
        </div>
      )) : <p className="text-sm text-gray-400">No notifications</p>}
    </div>
  );
}

export default function PermitViewModal({ isOpen, onClose, permit, clientView = false }) {
  const { user } = useAuth();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();
  const [galleryOpen, setGalleryOpen] = useState(false);
  const permitId = permit?.id;

  const { data: timeline = [] } = useQuery({
    queryKey: ['permitTimeline', permitId],
    queryFn: () => permitAPI.timeline(permitId).then((r) => r.data.data),
    enabled: Boolean(isOpen && permitId && !clientView),
  });

  const { data: auditLogs } = useQuery({
    queryKey: ['permitAudit', permitId],
    queryFn: () => dashboardAPI.auditLogs({ entityType: 'permit', entityId: permitId, perPage: 50 }).then((r) => r.data.data),
    enabled: Boolean(isOpen && permitId && !clientView),
    retry: false,
  });

  if (!permit || !isOpen) return null;

  const daysLeft = getDaysUntilExpiry(permit.dateExpy);
  const canManagePhotos = isAdmin(user?.role) && !clientView;
  const linkedUser = permit.user || permit.client;

  const resetMutation = useMutation({
    mutationFn: (id) => usersAPI.resetPassword(id),
    onSuccess: (res) => toast.success(`Temporary password: ${res.data.data.temporaryPassword}`),
    onError: (err) => toast.error(err.response?.data?.message || 'Reset failed'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id) => usersAPI.update(id, { status: 'INACTIVE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permits'] });
      toast.success('User deactivated');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Deactivate failed'),
  });

  const fields = [
    ['Permit Number', permit.permNo],
    ['Status', getStatusLabel(permit.status)],
    ['Permit Holder', permit.permHoldr],
    ['Proprietor', permit.proprietor],
    ['Region', permit.region],
    ['PENRO', permit.penro],
    ['District', permit.district],
    ['CENRO', permit.cenro],
    ['Municipality / City', permit.muniCity],
    ['PSGC', permit.psgc],
    ['CAP / DR', permit.capDr],
    ['Land Type', permit.typeLd],
    ['Issue Date', formatDate(permit.dateIssd)],
    ['Expiration Date', formatDate(permit.dateExpy)],
    ['Northings', permit.northings],
    ['Eastings', permit.eastings],
    ['Remarks', permit.remarks],
  ];

  if (!clientView) {
    fields.splice(14, 0,
      ['Client Email', linkedUser?.email || 'N/A'],
      ['Latitude', permit.latitude],
      ['Longitude', permit.longitude],
      ['Location Source', permit.locationSource],
    );
  }

  const clientTabs = ['General Information', 'Notifications', 'Establishment Photos'];
  const adminTabs = [
    'General Information',
    'Geo Tracking',
    'Establishment Photos',
    'Inspection History',
    'Renewal History',
    'Notification History',
    'Timeline',
    'Audit Logs',
  ];
  const tabs = clientView ? clientTabs : adminTabs;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Permit Details" size="2xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-lg font-bold">{permit.permNo}</h3>
          <span className={getStatusBadge(permit.status)}>{getStatusLabel(permit.status)}</span>
          {daysLeft !== null && (
            <span className={`text-xs font-medium px-2.5 py-1 rounded-lg ${
              daysLeft < 0
                ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                : daysLeft <= 30
                  ? 'bg-yellow-50 text-yellow-700 dark:bg-yellow-950/50 dark:text-yellow-300'
                  : 'bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300'
            }`}>
              {daysLeft < 0 ? `${Math.abs(daysLeft)} days overdue` : `${daysLeft} days remaining`}
            </span>
          )}
        </div>

        {!clientView && linkedUser && (
          <div className="card !p-4 border border-gray-100 dark:border-gray-800">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Linked User</p>
                <p className="font-semibold text-gray-900 dark:text-gray-100">{linkedUser.fullname}</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">{linkedUser.email}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Username: {linkedUser.username || 'N/A'} · Role: {linkedUser.role || 'CLIENT'} · Status: {linkedUser.status || 'ACTIVE'} · Last Login: {linkedUser.lastLoginAt ? formatDateTime(linkedUser.lastLoginAt) : 'Never'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={`/admin/users?q=${encodeURIComponent(linkedUser.email)}`} className="btn-secondary text-xs">View User</a>
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={async () => {
                    const ok = await confirm({ type: 'warning', title: 'Reset Password', message: `Reset password for ${linkedUser.fullname}?`, confirmText: 'Reset' });
                    if (ok) resetMutation.mutate(linkedUser.id);
                  }}
                >
                  Reset Password
                </button>
                <button
                  type="button"
                  className="btn-danger text-xs"
                  onClick={async () => {
                    const ok = await confirm({ type: 'warning', title: 'Deactivate User', message: `Deactivate ${linkedUser.fullname}?`, confirmText: 'Deactivate' });
                    if (ok) deactivateMutation.mutate(linkedUser.id);
                  }}
                >
                  Deactivate
                </button>
                <button type="button" className="btn-secondary text-xs" onClick={() => resetMutation.mutate(linkedUser.id)}>
                  Send Credentials
                </button>
              </div>
            </div>
          </div>
        )}

        <Tab.Group key={clientView ? 'client' : 'admin'}>
          <Tab.List className="flex flex-wrap gap-1 border-b border-gray-100 dark:border-gray-800 pb-2">
            {tabs.map((t) => (
              <Tab
                key={t}
                className={({ selected }) =>
                  classNames(
                    'px-3 py-1.5 text-xs rounded-lg font-medium outline-none',
                    selected ? 'bg-primary text-white' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  )
                }
              >
                {t}
              </Tab>
            ))}
          </Tab.List>

          <Tab.Panels className="pt-3 max-h-[60vh] overflow-y-auto">
            {clientView ? (
              <>
                <Tab.Panel>
                  <InfoGrid fields={fields} />
                </Tab.Panel>
                <Tab.Panel>
                  <NotificationsPanel logs={permit.notificationLogs} />
                </Tab.Panel>
                <Tab.Panel>
                  <PermitPhotosPanel
                    permitId={permit.id}
                    permit={permit}
                    galleryOpen={galleryOpen}
                    setGalleryOpen={setGalleryOpen}
                    adminCanUpload={false}
                    defaultCategory="ESTABLISHMENT"
                  />
                </Tab.Panel>
              </>
            ) : (
              <>
                <Tab.Panel>
                  <InfoGrid fields={fields} />
                </Tab.Panel>
                <Tab.Panel>
                  <div className="text-sm space-y-2">
                    <p><span className="text-gray-500">Northings:</span> {permit.northings || 'N/A'}</p>
                    <p><span className="text-gray-500">Eastings:</span> {permit.eastings || 'N/A'}</p>
                    <p><span className="text-gray-500">Latitude:</span> {permit.latitude ?? 'Not set'}</p>
                    <p><span className="text-gray-500">Longitude:</span> {permit.longitude ?? 'Not set'}</p>
                    <p><span className="text-gray-500">Source:</span> {permit.locationSource || 'N/A'}</p>
                    {permit.latitude != null && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        <a className="btn-secondary text-xs" href={`https://www.google.com/maps?q=${permit.latitude},${permit.longitude}`} target="_blank" rel="noreferrer">Google Maps</a>
                        <a className="btn-secondary text-xs" href={`https://www.openstreetmap.org/?mlat=${permit.latitude}&mlon=${permit.longitude}#map=16/${permit.latitude}/${permit.longitude}`} target="_blank" rel="noreferrer">OpenStreetMap</a>
                      </div>
                    )}
                  </div>
                </Tab.Panel>
                <Tab.Panel>
                  <PermitPhotosPanel
                    permitId={permit.id}
                    permit={permit}
                    galleryOpen={galleryOpen}
                    setGalleryOpen={setGalleryOpen}
                    adminCanUpload={canManagePhotos}
                    defaultCategory="ESTABLISHMENT"
                  />
                </Tab.Panel>
                <Tab.Panel>
                  <PermitPhotosPanel
                    permitId={permit.id}
                    permit={permit}
                    galleryOpen={galleryOpen}
                    setGalleryOpen={setGalleryOpen}
                    adminCanUpload={canManagePhotos}
                    defaultCategory="INSPECTION_BEFORE"
                    inspectionMode
                  />
                </Tab.Panel>
                <Tab.Panel>
                  <div className="space-y-2">
                    {permit.renewalHistory?.length > 0 ? permit.renewalHistory.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                        <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        <span>{formatDate(r.oldExpiration)} → {formatDate(r.newExpiration)}</span>
                        {r.renewedBy && <span>by {r.renewedBy}</span>}
                        {r.renewedAt && <span className="text-gray-400">({formatDateTime(r.renewedAt)})</span>}
                      </div>
                    )) : <p className="text-sm text-gray-400">No renewal history</p>}
                  </div>
                </Tab.Panel>
                <Tab.Panel>
                  <NotificationsPanel logs={permit.notificationLogs} />
                </Tab.Panel>
                <Tab.Panel>
                  <div className="space-y-3">
                    {timeline.length ? timeline.map((ev) => (
                      <div key={ev.id} className="flex gap-3 text-sm border-b border-gray-50 dark:border-gray-800 pb-2">
                        <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                        <div>
                          <p className="font-medium">{ev.title}</p>
                          <p className="text-xs text-gray-500">{ev.eventType.replace(/_/g, ' ')}</p>
                          {ev.remarks && <p className="text-xs text-gray-400">{ev.remarks}</p>}
                          <p className="text-xs text-gray-400 mt-0.5">
                            {ev.userName || 'System'} · {formatDateTime(ev.createdAt)}
                          </p>
                        </div>
                      </div>
                    )) : <p className="text-sm text-gray-400">No timeline events yet</p>}
                  </div>
                </Tab.Panel>
                <Tab.Panel>
                  <div className="space-y-2">
                    {(Array.isArray(auditLogs) ? auditLogs : auditLogs?.logs || []).length ? (
                      (Array.isArray(auditLogs) ? auditLogs : auditLogs.logs).map((a) => (
                        <div key={a.id} className="text-xs border-b border-gray-50 dark:border-gray-800 pb-2">
                          <p className="font-medium">{a.action}</p>
                          <p className="text-gray-400">{formatDateTime(a.createdAt)}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-400">No audit logs for this permit</p>
                    )}
                  </div>
                </Tab.Panel>
              </>
            )}
          </Tab.Panels>
        </Tab.Group>
      </div>
    </Modal>
  );
}
