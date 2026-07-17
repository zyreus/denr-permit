import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  MapContainer, TileLayer, Marker, Popup, useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { photoAPI, permitAPI } from '../../services/api';
import { formatDateTime, mediaUrl } from '../../utils/helpers';
import { useConfirm } from '../../contexts/ConfirmContext';
import 'leaflet/dist/leaflet.css';

function LocationPicker({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function PermitPhotosPanel({
  permitId,
  permit,
  galleryOpen,
  setGalleryOpen,
  adminCanUpload = true,
  defaultCategory = 'ESTABLISHMENT',
  inspectionMode = false,
}) {
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(
    inspectionMode ? 'INSPECTION_BEFORE' : defaultCategory
  );
  const [manualCoords, setManualCoords] = useState({
    latitude: '', longitude: '', northings: '', eastings: '',
  });
  const [pickMode, setPickMode] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [viewMode, setViewMode] = useState('grid');

  const { data: photos = [], isLoading } = useQuery({
    queryKey: ['permitPhotos', permitId, inspectionMode ? 'inspection' : 'all'],
    queryFn: () => permitAPI.getPhotos(permitId).then((r) => {
      const all = r.data.data || [];
      if (!inspectionMode) return all.filter((p) => p.category === 'ESTABLISHMENT' || p.category === 'RENEWAL' || !p.category);
      return all.filter((p) => ['INSPECTION_BEFORE', 'INSPECTION_AFTER', 'VIOLATION'].includes(p.category));
    }),
    enabled: Boolean(permitId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries(['permitPhotos', permitId]);
    queryClient.invalidateQueries(['mapPermit', permitId]);
    queryClient.invalidateQueries(['mapFilter']);
    queryClient.invalidateQueries(['photoStats']);
  };

  const uploadMutation = useMutation({
    mutationFn: (formData) => permitAPI.uploadPhotos(permitId, formData),
    onSuccess: (res) => {
      const warnings = (res.data.data || []).filter((p) => p.distanceWarning);
      if (warnings.length) {
        toast.error(`${warnings.length} photo(s) are more than 100m from registered coordinates`);
      } else {
        toast.success('Photos uploaded');
      }
      setDescription('');
      invalidate();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Upload failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => photoAPI.delete(id),
    onSuccess: () => { toast.success('Photo deleted'); invalidate(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Delete failed'),
  });

  const primaryMutation = useMutation({
    mutationFn: (id) => photoAPI.setPrimary(id),
    onSuccess: () => { toast.success('Primary photo set'); invalidate(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const handleFiles = (files) => {
    if (!files?.length) return;
    const form = new FormData();
    Array.from(files).forEach((f) => form.append('photos', f));
    if (description) form.append('description', description);
    form.append('category', category);
    if (manualCoords.latitude) form.append('latitude', manualCoords.latitude);
    if (manualCoords.longitude) form.append('longitude', manualCoords.longitude);
    if (manualCoords.northings) form.append('northings', manualCoords.northings);
    if (manualCoords.eastings) form.append('eastings', manualCoords.eastings);
    uploadMutation.mutate(form);
  };

  const active = photos[galleryIndex];

  return (
    <div className="space-y-4">
      {adminCanUpload && (
        <div className="space-y-3 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-3">
          <p className="text-sm font-medium">{inspectionMode ? 'Upload inspection photos' : 'Upload geotagged photos'}</p>
          <select className="input text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            {inspectionMode ? (
              <>
                <option value="INSPECTION_BEFORE">Before Inspection</option>
                <option value="INSPECTION_AFTER">After Inspection</option>
                <option value="VIOLATION">Violation</option>
              </>
            ) : (
              <>
                <option value="ESTABLISHMENT">Establishment</option>
                <option value="RENEWAL">Renewal</option>
              </>
            )}
          </select>
          <textarea
            className="input text-sm"
            rows={2}
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            {['latitude', 'longitude', 'northings', 'eastings'].map((k) => (
              <input
                key={k}
                className="input text-xs"
                placeholder={k}
                value={manualCoords[k]}
                onChange={(e) => setManualCoords((c) => ({ ...c, [k]: e.target.value }))}
              />
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
            <input type="checkbox" checked={pickMode} onChange={(e) => setPickMode(e.target.checked)} />
            Pick location on map (if no EXIF GPS)
          </label>
          {pickMode && (
            <div className="h-48 rounded overflow-hidden">
              <MapContainer
                center={[
                  permit?.latitude || 12.8797,
                  permit?.longitude || 121.774,
                ]}
                zoom={permit?.latitude ? 14 : 6}
                className="h-full w-full"
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <LocationPicker
                  onPick={(lat, lng) =>
                    setManualCoords((c) => ({
                      ...c,
                      latitude: String(lat),
                      longitude: String(lng),
                    }))
                  }
                />
                {manualCoords.latitude && manualCoords.longitude && (
                  <Marker
                    position={[parseFloat(manualCoords.latitude), parseFloat(manualCoords.longitude)]}
                    icon={L.divIcon({
                      className: '',
                      html: '<div style="width:14px;height:14px;border-radius:50%;background:#2E7D32;border:2px solid #fff"></div>',
                      iconSize: [14, 14],
                      iconAnchor: [7, 7],
                    })}
                  />
                )}
              </MapContainer>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/*"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <button
              type="button"
              className="btn-primary text-xs"
              disabled={uploadMutation.isPending}
              onClick={() => fileRef.current?.click()}
            >
              {uploadMutation.isPending ? 'Uploading…' : 'Select Images'}
            </button>
            <button
              type="button"
              className="btn-secondary text-xs"
              disabled={uploadMutation.isPending}
              onClick={() => cameraRef.current?.click()}
            >
              Take Photo
            </button>
          </div>
          <p className="text-[11px] text-gray-400">JPG, PNG, WEBP · max 10 MB each · GPS from EXIF when available</p>
        </div>
      )}

      {isLoading && <p className="text-sm text-gray-400">Loading photos…</p>}

      {!isLoading && photos.length === 0 && (
        <p className="text-sm text-gray-400">No photos yet</p>
      )}

      {photos.length > 0 && (
        <>
          <div className="flex gap-2">
            <button type="button" className={`text-xs px-2 py-1 rounded ${viewMode === 'grid' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800'}`} onClick={() => setViewMode('grid')}>Grid</button>
            <button type="button" className={`text-xs px-2 py-1 rounded ${viewMode === 'timeline' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800'}`} onClick={() => setViewMode('timeline')}>Timeline</button>
            <button type="button" className="btn-secondary text-xs ml-auto" onClick={() => { setGalleryIndex(0); setGalleryOpen(true); }}>Fullscreen Gallery</button>
          </div>

          <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
            {photos.map((photo, idx) => (
              <div key={photo.id} className="border border-gray-100 dark:border-gray-800 rounded-lg overflow-hidden">
                <button type="button" className="w-full" onClick={() => { setGalleryIndex(idx); setGalleryOpen(true); }}>
                  <img src={mediaUrl(photo.thumbPath || photo.photoPath)} alt={photo.photoName} className="w-full h-32 object-cover" loading="lazy" decoding="async" />
                </button>
                <div className="p-2 text-xs space-y-1">
                  {photo.isPrimary && <span className="text-primary font-semibold">Primary</span>}
                  <p className="text-gray-500">{formatDateTime(photo.capturedAt || photo.createdAt)}</p>
                  <p className="truncate">{photo.uploader?.fullname}</p>
                  {(photo.latitude != null) && (
                    <p className="text-gray-400">{photo.latitude.toFixed?.(5) ?? photo.latitude}, {photo.longitude.toFixed?.(5) ?? photo.longitude}</p>
                  )}
                  {photo.distanceMeters != null && (
                    <p className={photo.distanceMeters > 100 ? 'text-amber-600' : 'text-gray-400'}>
                      {Math.round(photo.distanceMeters)} m from permit
                      {photo.distanceMeters > 100 ? ' ⚠' : ''}
                    </p>
                  )}
                  {photo.description && <p className="line-clamp-2">{photo.description}</p>}
                  <div className="flex flex-wrap gap-1 pt-1">
                    <a className="btn-secondary !text-[10px] !py-1 !px-2" href={mediaUrl(photo.largePath || photo.photoPath)} target="_blank" rel="noreferrer">View</a>
                    <a className="btn-secondary !text-[10px] !py-1 !px-2" href={mediaUrl(photo.photoPath)} download={photo.photoName}>Download</a>
                    {photo.latitude != null && (
                      <a
                        className="btn-secondary !text-[10px] !py-1 !px-2"
                        href={`https://www.google.com/maps?q=${photo.latitude},${photo.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open Location
                      </a>
                    )}
                    {adminCanUpload && !photo.isPrimary && (
                      <button type="button" className="btn-secondary !text-[10px] !py-1 !px-2" onClick={() => primaryMutation.mutate(photo.id)}>Set Primary</button>
                    )}
                    {adminCanUpload && (
                      <button
                        type="button"
                        className="btn-secondary !text-[10px] !py-1 !px-2 text-red-600"
                        onClick={async () => {
                          const ok = await confirm({
                            type: 'delete',
                            title: 'Delete Photo',
                            message: 'Are you sure you want to permanently delete this photo?\n\nThis action cannot be undone.',
                            confirmText: 'Delete',
                            cancelText: 'Cancel',
                          });
                          if (ok) deleteMutation.mutate(photo.id);
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Photo markers near establishment */}
          {photos.some((p) => p.latitude != null) && (
            <div className="h-56 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
              <MapContainer
                center={[
                  photos.find((p) => p.latitude)?.latitude || permit?.latitude || 12.8797,
                  photos.find((p) => p.longitude)?.longitude || permit?.longitude || 121.774,
                ]}
                zoom={15}
                className="h-full w-full"
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {photos.filter((p) => p.latitude != null).map((p) => (
                  <Marker
                    key={p.id}
                    position={[p.latitude, p.longitude]}
                    eventHandlers={{ click: () => { setGalleryIndex(photos.findIndex((x) => x.id === p.id)); setGalleryOpen(true); } }}
                  >
                    <Popup>
                      <div className="text-xs space-y-1">
                        <img src={mediaUrl(p.thumbPath || p.photoPath)} alt="" className="w-28 h-20 object-cover rounded" loading="lazy" decoding="async" />
                        <p>{formatDateTime(p.capturedAt)}</p>
                        <p>{p.description || p.photoName}</p>
                        <p>{p.latitude}, {p.longitude}</p>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          )}
        </>
      )}

      {galleryOpen && active && (
        <div className="fixed inset-0 z-[3000] bg-black/90 flex flex-col">
          <div className="flex items-center justify-between p-3 text-white">
            <p className="text-sm">{galleryIndex + 1} / {photos.length}</p>
            <button type="button" className="text-sm underline" onClick={() => setGalleryOpen(false)}>Close</button>
          </div>
          <div className="flex-1 flex items-center justify-center px-4 relative">
            <button
              type="button"
              className="absolute left-4 text-white text-3xl"
              onClick={() => setGalleryIndex((i) => (i - 1 + photos.length) % photos.length)}
            >
              ‹
            </button>
            <img
              src={mediaUrl(active.largePath || active.photoPath)}
              alt={active.photoName}
              className="max-h-[80vh] max-w-full object-contain"
            />
            <button
              type="button"
              className="absolute right-4 text-white text-3xl"
              onClick={() => setGalleryIndex((i) => (i + 1) % photos.length)}
            >
              ›
            </button>
          </div>
          <div className="p-4 text-white text-sm text-center space-y-1">
            <p>{active.description || active.photoName}</p>
            <p className="text-gray-300">{formatDateTime(active.capturedAt || active.createdAt)}</p>
            {active.latitude != null && (
              <p className="text-gray-400">{active.latitude}, {active.longitude} · N {active.northings} E {active.eastings}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
