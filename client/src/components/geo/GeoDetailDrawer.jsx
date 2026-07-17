import { Fragment, useState } from 'react';
import { Dialog, Transition, Tab } from '@headlessui/react';
import { useQuery } from '@tanstack/react-query';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { mapAPI, permitAPI } from '../../services/api';
import { formatCurrency, formatDate, formatDateTime, getStatusBadge, getStatusLabel, mediaUrl } from '../../utils/helpers';
import PermitPhotosPanel from './PermitPhotosPanel';

function classNames(...classes) {
  return classes.filter(Boolean).join(' ');
}

export default function GeoDetailDrawer({ permitId, onClose, onEdit, onRenew, onEmail }) {
  const open = Boolean(permitId);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const { data: permit, isLoading } = useQuery({
    queryKey: ['mapPermit', permitId],
    queryFn: () => mapAPI.getById(permitId).then((r) => r.data.data),
    enabled: open,
  });

  const { data: qr } = useQuery({
    queryKey: ['permitQr', permitId],
    queryFn: () => permitAPI.qr(permitId).then((r) => r.data.data),
    enabled: open,
  });

  const tabs = ['General', 'Client', 'Renewals', 'Emails', 'Collections', 'Photos', 'QR'];

  return (
    <Transition show={open} as={Fragment}>
      <Dialog as="div" className="relative z-[2000]" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden">
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <Transition.Child
                as={Fragment}
                enter="transform transition ease-out duration-300"
                enterFrom="translate-x-full"
                enterTo="translate-x-0"
                leave="transform transition ease-in duration-200"
                leaveFrom="translate-x-0"
                leaveTo="translate-x-full"
              >
                <Dialog.Panel className="pointer-events-auto w-screen max-w-xl bg-white dark:bg-gray-900 shadow-2xl flex flex-col">
                  <div className="flex items-start justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800">
                    <div>
                      <Dialog.Title className="text-lg font-bold">
                        {permit?.permNo || 'Permit Details'}
                      </Dialog.Title>
                      {permit && (
                        <span className={`${getStatusBadge(permit.status)} mt-1 inline-block`}>
                          {getStatusLabel(permit.status)}
                        </span>
                      )}
                    </div>
                    <button type="button" onClick={onClose} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
                      <XMarkIcon className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto px-5 py-4">
                    {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
                    {permit && (
                      <>
                        {permit.photos?.find((p) => p.isPrimary)?.mediumPath && (
                          <img
                            src={mediaUrl(permit.photos.find((p) => p.isPrimary).mediumPath)}
                            alt="Primary establishment"
                            className="w-full h-44 object-cover rounded-lg mb-4"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        )}

                        <div className="flex flex-wrap gap-2 mb-4">
                          <button type="button" className="btn-primary text-xs" onClick={() => onEdit?.(permit)}>Edit</button>
                          <button type="button" className="btn-secondary text-xs" onClick={() => onRenew?.(permit)}>Renew</button>
                          <button type="button" className="btn-secondary text-xs" onClick={() => onEmail?.(permit)}>Email</button>
                          {permit.latitude != null && (
                            <a
                              className="btn-secondary text-xs"
                              href={`https://www.google.com/maps?q=${permit.latitude},${permit.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Google Maps
                            </a>
                          )}
                          {permit.photos?.length > 0 && (
                            <button type="button" className="btn-secondary text-xs" onClick={() => setGalleryOpen(true)}>
                              Open Gallery
                            </button>
                          )}
                        </div>

                        {permit.approximate && (
                          <div className="mb-3 text-xs px-2 py-1.5 rounded bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                            Approximate Location — geocoded from municipality/PSGC
                          </div>
                        )}

                        <Tab.Group>
                          <Tab.List className="flex flex-wrap gap-1 mb-4">
                            {tabs.map((t) => (
                              <Tab
                                key={t}
                                className={({ selected }) =>
                                  classNames(
                                    'px-2.5 py-1.5 text-xs rounded-lg font-medium outline-none',
                                    selected
                                      ? 'bg-primary text-white'
                                      : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                                  )
                                }
                              >
                                {t}
                              </Tab>
                            ))}
                          </Tab.List>
                          <Tab.Panels>
                            <Tab.Panel>
                              <InfoGrid
                                fields={[
                                  ['Permit Holder', permit.permHoldr],
                                  ['Proprietor', permit.proprietor],
                                  ['Land Type', permit.typeLd],
                                  ['Region', permit.region],
                                  ['PENRO', permit.penro],
                                  ['District', permit.district],
                                  ['CENRO', permit.cenro],
                                  ['Municipality', permit.muniCity],
                                  ['PSGC', permit.psgc],
                                  ['CAP/DR', permit.capDr],
                                  ['Issue Date', formatDate(permit.dateIssd)],
                                  ['Expiration', formatDate(permit.dateExpy)],
                                  ['Northings', permit.northings],
                                  ['Eastings', permit.eastings],
                                  ['Latitude', permit.latitude],
                                  ['Longitude', permit.longitude],
                                  ['Location Source', permit.locationSource],
                                  ['Remarks', permit.remarks],
                                ]}
                              />
                            </Tab.Panel>
                            <Tab.Panel>
                              <InfoGrid
                                fields={[
                                  ['Name', permit.client?.fullname],
                                  ['Email', permit.client?.email],
                                  ['Contact', permit.client?.contactNumber],
                                  ['Address', permit.client?.address],
                                ]}
                              />
                            </Tab.Panel>
                            <Tab.Panel>
                              <HistoryList
                                items={permit.renewalHistory}
                                empty="No renewal history"
                                render={(r) => (
                                  <div>
                                    <p>{formatDate(r.oldExpiration)} → {formatDate(r.newExpiration)}</p>
                                    <p className="text-gray-400">{r.renewedBy} · {formatDateTime(r.renewedAt)}</p>
                                  </div>
                                )}
                              />
                            </Tab.Panel>
                            <Tab.Panel>
                              <HistoryList
                                items={permit.notificationLogs}
                                empty="No email history"
                                render={(n) => (
                                  <div className="flex justify-between gap-2">
                                    <div>
                                      <p className="font-medium">{n.subject || n.notificationType}</p>
                                      <p className="text-gray-400">{formatDateTime(n.sentAt)}</p>
                                    </div>
                                    <span className="text-xs">{n.status}</span>
                                  </div>
                                )}
                              />
                            </Tab.Panel>
                            <Tab.Panel>
                              <HistoryList
                                items={permit.collections}
                                empty="No collection history"
                                render={(c) => (
                                  <div className="flex justify-between">
                                    <div>
                                      <p className="font-medium">{c.orNumber}</p>
                                      <p className="text-gray-400">{formatDate(c.collectionDate)}</p>
                                    </div>
                                    <span className="text-primary font-semibold">{formatCurrency(c.amount)}</span>
                                  </div>
                                )}
                              />
                            </Tab.Panel>
                            <Tab.Panel>
                              <PermitPhotosPanel
                                permitId={permit.id}
                                permit={permit}
                                galleryOpen={galleryOpen}
                                setGalleryOpen={setGalleryOpen}
                              />
                            </Tab.Panel>
                            <Tab.Panel>
                              {qr?.qrCode ? (
                                <img
                                  src={qr.qrCode}
                                  alt="QR Code"
                                  className="w-48 h-48 mx-auto"
                                />
                              ) : (
                                <p className="text-sm text-gray-400">QR code unavailable</p>
                              )}
                            </Tab.Panel>
                          </Tab.Panels>
                        </Tab.Group>
                      </>
                    )}
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}

function InfoGrid({ fields }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
      {fields.map(([label, value]) => (
        <div key={label} className="border-b border-gray-100 dark:border-gray-800 pb-2">
          <p className="text-xs text-gray-500">{label}</p>
          <p className="font-medium break-words">{value ?? 'N/A'}</p>
        </div>
      ))}
    </div>
  );
}

function HistoryList({ items, empty, render }) {
  if (!items?.length) return <p className="text-sm text-gray-400">{empty}</p>;
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.id} className="text-sm border-b border-gray-50 dark:border-gray-800 pb-2">
          {render(item)}
        </div>
      ))}
    </div>
  );
}
