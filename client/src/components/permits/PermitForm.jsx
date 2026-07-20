import { useCallback, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import exifr from 'exifr';
import toast from 'react-hot-toast';
import { CameraIcon, PhotoIcon, XMarkIcon, MapPinIcon, EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { permitAPI } from '../../services/api';
import { toDateInputValue } from '../../utils/helpers';
import { latLngToUtm } from '../../utils/geo';
import PermitLocationPicker from './PermitLocationPicker';

function getDefaultValues(permit) {
  if (!permit) {
    return {
      latitude: '',
      longitude: '',
      northings: '',
      eastings: '',
      locationSource: '',
      password: '',
    };
  }
  return {
    ...permit,
    dateIssd: toDateInputValue(permit.dateIssd),
    dateExpy: toDateInputValue(permit.dateExpy),
    userId: permit.userId ?? '',
    clientEmail: permit.user?.email || permit.client?.email || '',
    contactNumber: permit.user?.contactNumber || permit.client?.contactNumber || '',
    username: permit.user?.username || permit.client?.username || '',
    password: '',
    latitude: permit.latitude ?? '',
    longitude: permit.longitude ?? '',
    locationSource: permit.locationSource || '',
  };
}

const MAX_FILES = 10;
const MAX_SIZE = 10 * 1024 * 1024;

export default function PermitForm({ permit, onSuccess }) {
  const queryClient = useQueryClient();
  const cameraRef = useRef(null);
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    defaultValues: getDefaultValues(permit),
  });

  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [photoMeta, setPhotoMeta] = useState([]);
  const [gpsWarning, setGpsWarning] = useState(null);
  const [photoCategory, setPhotoCategory] = useState('ESTABLISHMENT');
  const [photoDescription, setPhotoDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const latitude = watch('latitude');
  const longitude = watch('longitude');
  const northings = watch('northings');
  const eastings = watch('eastings');

  const applyLatLng = useCallback((lat, lng, extras = {}) => {
    const utm = latLngToUtm(lat, lng);
    setValue('latitude', Number(lat.toFixed(8)));
    setValue('longitude', Number(lng.toFixed(8)));
    setValue('northings', utm.northings);
    setValue('eastings', utm.eastings);
    setValue('locationSource', extras.source || 'MANUAL');
    if (extras.muniCity) setValue('muniCity', extras.muniCity);
    setGpsWarning(null);
  }, [setValue]);

  const processFiles = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;

    if (pendingPhotos.length + list.length > MAX_FILES) {
      toast.error(`Maximum ${MAX_FILES} images`);
      return;
    }

    const nextFiles = [];
    const nextMeta = [];

    for (const file of list) {
      if (file.size > MAX_SIZE) {
        toast.error(`${file.name} exceeds 10 MB`);
        continue;
      }
      const preview = URL.createObjectURL(file);
      let meta = { hasGps: false, preview, name: file.name, size: file.size };

      try {
        const exif = await exifr.parse(file, {
          gps: true,
          exif: true,
          pick: ['latitude', 'longitude', 'DateTimeOriginal', 'CreateDate', 'Make', 'Model', 'GPSHPositioningError'],
        });
        if (exif?.latitude != null && exif?.longitude != null) {
          meta = {
            ...meta,
            hasGps: true,
            latitude: exif.latitude,
            longitude: exif.longitude,
            capturedAt: exif.DateTimeOriginal || exif.CreateDate || null,
            deviceMake: exif.Make || null,
            cameraModel: exif.Model || null,
            gpsAccuracy: exif.GPSHPositioningError ?? null,
          };
          applyLatLng(exif.latitude, exif.longitude, { source: 'PHOTO_EXIF' });
          toast.success(`GPS extracted from ${file.name}`);
        }
      } catch {
        /* no exif */
      }

      nextFiles.push(file);
      nextMeta.push(meta);
    }

    setPendingPhotos((p) => [...p, ...nextFiles].slice(0, MAX_FILES));
    setPhotoMeta((m) => [...m, ...nextMeta].slice(0, MAX_FILES));

    if (nextMeta.length && nextMeta.every((m) => !m.hasGps)) {
      setGpsWarning('No GPS Metadata Found — pin the location on the map or enter coordinates manually.');
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] },
    maxSize: MAX_SIZE,
    multiple: true,
    onDrop: (accepted) => processFiles(accepted),
  });

  const removePending = (idx) => {
    setPendingPhotos((p) => p.filter((_, i) => i !== idx));
    setPhotoMeta((m) => {
      const copy = [...m];
      if (copy[idx]?.preview) URL.revokeObjectURL(copy[idx].preview);
      return copy.filter((_, i) => i !== idx);
    });
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['permits'] });
    queryClient.invalidateQueries({ queryKey: ['mapFilter'] });
    queryClient.invalidateQueries({ queryKey: ['photoStats'] });
    queryClient.invalidateQueries({ queryKey: ['adminDashboard'] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const onSubmit = async (data) => {
    setSaving(true);
    try {
      const payload = {
        ...data,
        userId: data.userId ? parseInt(data.userId, 10) : null,
        dateIssd: data.dateIssd || null,
        dateExpy: data.dateExpy || null,
        latitude: data.latitude !== '' && data.latitude != null ? parseFloat(data.latitude) : null,
        longitude: data.longitude !== '' && data.longitude != null ? parseFloat(data.longitude) : null,
        locationSource: data.locationSource || (data.latitude ? 'MANUAL' : null),
        username: data.username?.trim() || null,
      };

      // Never send empty password — keeps existing hash unchanged
      if (!payload.password) delete payload.password;

      let saved;
      if (permit) {
        const res = await permitAPI.update(permit.id, payload);
        saved = res.data.data;
        toast.success('Permit updated');
      } else {
        delete payload.password;
        const res = await permitAPI.create(payload);
        saved = res.data.data;
        toast.success('Permit created');
      }

      if (pendingPhotos.length && saved?.id) {
        const form = new FormData();
        pendingPhotos.forEach((f) => form.append('photos', f));
        if (photoDescription) form.append('description', photoDescription);
        form.append('category', photoCategory);
        if (payload.latitude != null) form.append('latitude', String(payload.latitude));
        if (payload.longitude != null) form.append('longitude', String(payload.longitude));
        if (payload.northings) form.append('northings', payload.northings);
        if (payload.eastings) form.append('eastings', payload.eastings);
        form.append('updatePermitLocation', 'true');

        await permitAPI.uploadPhotos(saved.id, form);
        toast.success(`${pendingPhotos.length} photo(s) uploaded — GIS map updated`);
      }

      invalidateAll();
      onSuccess?.(saved);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save permit');
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { name: 'permNo', label: 'Permit Number', required: true },
    { name: 'permHoldr', label: 'Permit Holder' },
    { name: 'proprietor', label: 'Proprietor' },
    { name: 'penro', label: 'PENRO' },
    { name: 'district', label: 'District' },
    { name: 'cenro', label: 'CENRO' },
    { name: 'muniCity', label: 'Municipality/City' },
    { name: 'psgc', label: 'PSGC' },
    { name: 'capDr', label: 'CAP/DR' },
    { name: 'typeLd', label: 'Land Type' },
    { name: 'dateIssd', label: 'Date Issued', type: 'date' },
    { name: 'dateExpy', label: 'Expiration Date', type: 'date' },
  ];

  const PH_REGIONS = [
    'NCR (National Capital Region)',
    'CAR (Cordillera Administrative Region)',
    'Region I (Ilocos Region)',
    'Region II (Cagayan Valley)',
    'Region III (Central Luzon)',
    'Region IV-A (CALABARZON)',
    'MIMAROPA Region',
    'Region V (Bicol Region)',
    'Region VI (Western Visayas)',
    'Region VII (Central Visayas)',
    'Region VIII (Eastern Visayas)',
    'Region IX (Zamboanga Peninsula)',
    'Region X (Northern Mindanao)',
    'Region XI (Davao Region)',
    'Region XII (SOCCSKSARGEN)',
    'Region XIII (Caraga)',
    'BARMM (Bangsamoro Autonomous Region in Muslim Mindanao)',
  ];

  const regionOptions = permit?.region && !PH_REGIONS.includes(permit.region)
    ? [permit.region, ...PH_REGIONS]
    : PH_REGIONS;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 max-h-[75vh] overflow-y-auto pr-2">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="label">Region</label>
          <select className="input-field" {...register('region')}>
            <option value="">Select region</option>
            {regionOptions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
        {fields.map((f) => (
          <div key={f.name}>
            <label className="label">{f.label}</label>
            <input
              type={f.type || 'text'}
              className="input-field"
              {...register(f.name, f.required ? { required: `${f.label} is required` } : {})}
            />
            {errors[f.name] && <p className="text-red-500 text-xs mt-1">{errors[f.name].message}</p>}
          </div>
        ))}
        <div>
          <label className="label">Client Email *</label>
          <input
            type="email"
            className="input-field"
            disabled={Boolean(permit)}
            {...register('clientEmail', !permit ? { required: 'Client email is required' } : {})}
          />
          {errors.clientEmail && <p className="text-red-500 text-xs mt-1">{errors.clientEmail.message}</p>}
        </div>
        <div>
          <label className="label">Contact Number *</label>
          <input
            className="input-field"
            disabled={Boolean(permit)}
            {...register('contactNumber', !permit ? { required: 'Contact number is required' } : {})}
          />
          {errors.contactNumber && <p className="text-red-500 text-xs mt-1">{errors.contactNumber.message}</p>}
        </div>
        <div className="space-y-4">
          <div>
            <label className="label">{permit ? 'Username' : 'Username (optional)'}</label>
            <input
              className="input-field"
              {...register('username')}
              autoComplete="off"
            />
            {errors.username && <p className="text-red-500 text-xs mt-1">{errors.username.message}</p>}
          </div>
          {permit && (
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input-field pr-10"
                  placeholder="Enter password"
                  autoComplete="new-password"
                  {...register('password', {
                    validate: (value) => {
                      if (!value) return true;
                      if (value.length < 8) return 'Password must be at least 8 characters';
                      if (value.length > 100) return 'Password must be at most 100 characters';
                      return true;
                    },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeSlashIcon className="w-5 h-5" />
                  ) : (
                    <EyeIcon className="w-5 h-5" />
                  )}
                </button>
              </div>
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
              <p className="text-xs text-gray-400 mt-1">Leave blank to keep the current password</p>
            </div>
          )}
        </div>
      </div>

      {/* Coordinates */}
      <div className="card !p-4 space-y-3 border border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <MapPinIcon className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Location Coordinates</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="label">Northings</label>
            <input className="input-field" {...register('northings')} />
          </div>
          <div>
            <label className="label">Eastings</label>
            <input className="input-field" {...register('eastings')} />
          </div>
          <div>
            <label className="label">Latitude</label>
            <input
              className="input-field"
              type="number"
              step="any"
              {...register('latitude')}
              onBlur={(e) => {
                const lat = parseFloat(e.target.value);
                const lng = parseFloat(longitude);
                if (Number.isFinite(lat) && Number.isFinite(lng)) applyLatLng(lat, lng);
              }}
            />
          </div>
          <div>
            <label className="label">Longitude</label>
            <input
              className="input-field"
              type="number"
              step="any"
              {...register('longitude')}
              onBlur={(e) => {
                const lng = parseFloat(e.target.value);
                const lat = parseFloat(latitude);
                if (Number.isFinite(lat) && Number.isFinite(lng)) applyLatLng(lat, lng);
              }}
            />
          </div>
        </div>
        <input type="hidden" {...register('locationSource')} />
        <p className="text-xs text-gray-500">
          Current: N {northings || '—'} · E {eastings || '—'} · Lat {latitude || '—'} · Lng {longitude || '—'}
        </p>
        <PermitLocationPicker
          latitude={latitude}
          longitude={longitude}
          onChange={(lat, lng, extras) => applyLatLng(lat, lng, { ...extras, source: 'MANUAL' })}
        />
      </div>

      {/* Establishment Photo */}
      <div className="card !p-4 space-y-3 border border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <PhotoIcon className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Establishment Photo</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="label">Photo Category</label>
            <select className="input-field" value={photoCategory} onChange={(e) => setPhotoCategory(e.target.value)}>
              <option value="ESTABLISHMENT">Establishment</option>
              <option value="INSPECTION_BEFORE">Before Inspection</option>
              <option value="INSPECTION_AFTER">After Inspection</option>
              <option value="RENEWAL">Renewal Photos</option>
              <option value="VIOLATION">Violation Photos</option>
            </select>
          </div>
          <div>
            <label className="label">Description</label>
            <input
              className="input-field"
              value={photoDescription}
              onChange={(e) => setPhotoDescription(e.target.value)}
              placeholder="Optional notes"
            />
          </div>
        </div>

        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
            isDragActive
              ? 'border-primary bg-green-50 dark:bg-green-950/30'
              : 'border-gray-300 dark:border-gray-600 hover:border-primary'
          }`}
        >
          <input {...getInputProps()} />
          <PhotoIcon className="w-10 h-10 mx-auto text-gray-400 mb-2" />
          <p className="text-sm font-medium">Drag & drop photos here, or browse</p>
          <p className="text-xs text-gray-400 mt-1">JPG, PNG, WEBP · max 10 images · 10 MB each</p>
        </div>

        <div className="flex gap-2">
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => processFiles(e.target.files)}
          />
          <button type="button" className="btn-secondary text-sm" onClick={() => cameraRef.current?.click()}>
            <CameraIcon className="w-4 h-4 inline mr-1" />
            Capture with Camera
          </button>
        </div>

        {gpsWarning && (
          <div className="text-xs px-3 py-2 rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            {gpsWarning}
          </div>
        )}

        {pendingPhotos.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {pendingPhotos.map((file, idx) => (
              <div key={`${file.name}-${idx}`} className="relative rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                <img src={photoMeta[idx]?.preview} alt="" className="w-full h-28 object-cover" loading="lazy" decoding="async" />
                <button
                  type="button"
                  className="absolute top-1 right-1 p-1 rounded-full bg-black/60 text-white"
                  onClick={() => removePending(idx)}
                >
                  <XMarkIcon className="w-4 h-4" />
                </button>
                <div className="p-1.5 text-[10px] space-y-0.5">
                  <p className="truncate font-medium">{file.name}</p>
                  {photoMeta[idx]?.hasGps ? (
                    <p className="text-green-600">GPS ✓ {photoMeta[idx].latitude?.toFixed?.(5)}, {photoMeta[idx].longitude?.toFixed?.(5)}</p>
                  ) : (
                    <p className="text-amber-600">No GPS</p>
                  )}
                  {photoMeta[idx]?.deviceMake && (
                    <p className="text-gray-400 truncate">{photoMeta[idx].deviceMake} {photoMeta[idx].cameraModel}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="label">Remarks</label>
        <textarea className="input-field" rows={3} {...register('remarks')} />
      </div>

      <div className="flex justify-end gap-2 pt-2 sticky bottom-0 bg-white dark:bg-gray-900 py-2">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Saving…' : permit ? 'Update Permit' : 'Save Permit'}
        </button>
      </div>
    </form>
  );
}
