import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { MAP_STATUS_COLORS } from '../../utils/helpers';
import 'leaflet/dist/leaflet.css';

function FitMarkers({ markers }) {
  const map = useMap();
  useEffect(() => {
    if (!markers?.length) return;
    const bounds = L.latLngBounds(markers.map((m) => [m.latitude, m.longitude]));
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.2));
  }, [markers, map]);
  return null;
}

const makeDot = (status) =>
  L.divIcon({
    className: '',
    html: `<div style="width:12px;height:12px;border-radius:50%;background:${MAP_STATUS_COLORS[status] || '#2E7D32'};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35)"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });

export default function DashboardMapPreview({ markers = [] }) {
  const center = useMemo(() => {
    if (markers[0]) return [markers[0].latitude, markers[0].longitude];
    return [12.8797, 121.774];
  }, [markers]);

  return (
    <div className="relative h-56 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700">
      <MapContainer center={center} zoom={6} className="h-full w-full z-0" zoomControl={false} scrollWheelZoom={false} dragging={false} doubleClickZoom={false}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OSM" />
        <FitMarkers markers={markers} />
        {markers.map((m) => (
          <Marker key={m.id} position={[m.latitude, m.longitude]} icon={makeDot(m.status)} />
        ))}
      </MapContainer>
      <div className="absolute bottom-3 left-3 right-3 z-[1000]">
        <Link to="/admin/geo-tracking" className="btn-primary text-xs w-full justify-center inline-flex">
          Open Full GIS Map
        </Link>
      </div>
      {!markers.length && (
        <div className="absolute inset-0 z-[500] flex items-center justify-center bg-white/50 dark:bg-gray-900/50 text-xs text-gray-500">
          No map markers yet
        </div>
      )}
    </div>
  );
}
