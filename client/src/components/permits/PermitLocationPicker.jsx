import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position, Math.max(map.getZoom(), 14));
  }, [position?.[0], position?.[1]]);
  return null;
}

const pinIcon = L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;border-radius:50% 50% 50% 0;background:#2E7D32;transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 18],
});

/**
 * Interactive pin map for Add/Edit Permit.
 */
export default function PermitLocationPicker({
  latitude,
  longitude,
  onChange,
  height = '260px',
  searchPlaceholder = 'Search municipality…',
}) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const position = useMemo(() => {
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
    return null;
  }, [latitude, longitude]);

  const center = position || [12.8797, 121.774];

  const searchMunicipality = async () => {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const q = encodeURIComponent(`${query.trim()}, Philippines`);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ph&q=${q}`,
        { headers: { Accept: 'application/json' } }
      );
      const data = await res.json();
      if (data?.[0]) {
        onChange(parseFloat(data[0].lat), parseFloat(data[0].lon), {
          muniCity: data[0].display_name?.split(',')[0] || query.trim(),
        });
      }
    } catch {
      /* ignore */
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          className="input-field flex-1 text-sm"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), searchMunicipality())}
        />
        <button type="button" className="btn-secondary text-sm" onClick={searchMunicipality} disabled={searching}>
          {searching ? '…' : 'Search'}
        </button>
      </div>
      <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700" style={{ height }}>
        <MapContainer center={center} zoom={position ? 14 : 6} className="h-full w-full" scrollWheelZoom>
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler onPick={(lat, lng) => onChange(lat, lng)} />
          <Recenter position={position} />
          {position && (
            <Marker
              position={position}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const ll = e.target.getLatLng();
                  onChange(ll.lat, ll.lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <p className="text-[11px] text-gray-500">
        Click the map or drag the marker to set location. Coordinates sync to latitude, longitude, northings, and eastings.
      </p>
    </div>
  );
}
