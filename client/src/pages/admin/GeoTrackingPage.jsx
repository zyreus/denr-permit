import { useMemo, useState, useRef, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, CircleMarker, Polyline } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  MagnifyingGlassIcon, AdjustmentsHorizontalIcon,
  PrinterIcon, MapIcon, FireIcon, ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';
import { mapAPI, permitAPI } from '../../services/api';
import { formatDate, MAP_STATUS_COLORS, getStatusLabel, downloadBlob, mediaUrl } from '../../utils/helpers';
import StatCard from '../../components/ui/StatCard';
import { CardSkeleton } from '../../components/ui/Skeleton';
import GeoDetailDrawer from '../../components/geo/GeoDetailDrawer';
import PermitForm from '../../components/permits/PermitForm';
import RenewPermitModal from '../../components/permits/RenewPermitModal';
import SendEmailModal from '../../components/permits/SendEmailModal';
import Modal from '../../components/ui/Modal';
import {
  Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import toast from 'react-hot-toast';
import 'leaflet/dist/leaflet.css';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

// Fix default marker icons in Vite
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const STATUS_COLOR = MAP_STATUS_COLORS;

const makeIcon = (status, { approximate, hasPhotos, hasInspection } = {}) => {
  const color = STATUS_COLOR[status] || STATUS_COLOR.ACTIVE;
  const badges = [
    hasPhotos ? `<span style="position:absolute;top:-6px;right:-8px;font-size:10px;background:#fff;border-radius:50%;padding:1px;box-shadow:0 0 2px #0003">📷</span>` : '',
    hasInspection ? `<span style="position:absolute;bottom:-6px;right:-8px;font-size:10px;background:#fff;border-radius:50%;padding:1px;box-shadow:0 0 2px #0003">📋</span>` : '',
  ].join('');
  const html = `
    <div style="position:relative;width:22px;height:22px;">
      <div style="
        width:22px;height:22px;border-radius:50%;
        background:${color};border:2px solid #fff;
        box-shadow:0 1px 4px rgba(0,0,0,.45);
        ${approximate ? 'outline:2px dashed #f59e0b;outline-offset:2px;' : ''}
      "></div>
      ${badges}
    </div>
  `;
  return L.divIcon({
    html,
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
};

function FitBounds({ permits }) {
  const map = useMap();
  useEffect(() => {
    if (!permits?.length) return;
    const bounds = L.latLngBounds(permits.map((p) => [p.latitude, p.longitude]));
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.15));
  }, [permits, map]);
  return null;
}

function HeatLayer({ permits, enabled }) {
  const map = useMap();
  useEffect(() => {
    if (!enabled || !permits?.length) return undefined;
    let layer;
    let cancelled = false;
    (async () => {
      await import('leaflet.heat');
      if (cancelled) return;
      const points = permits.map((p) => [p.latitude, p.longitude, 0.6]);
      layer = L.heatLayer(points, { radius: 28, blur: 22, maxZoom: 14 }).addTo(map);
    })();
    return () => {
      cancelled = true;
      if (layer) map.removeLayer(layer);
    };
  }, [permits, enabled, map]);
  return null;
}

function MeasureTool({ active }) {
  const map = useMap();
  const [points, setPoints] = useState([]);

  useEffect(() => {
    if (!active) {
      setPoints([]);
      return undefined;
    }
    const onClick = (e) => {
      setPoints((prev) => [...prev, [e.latlng.lat, e.latlng.lng]]);
    };
    map.on('click', onClick);
    map.getContainer().style.cursor = 'crosshair';
    return () => {
      map.off('click', onClick);
      map.getContainer().style.cursor = '';
    };
  }, [active, map]);

  if (!active || points.length === 0) return null;

  let distanceM = 0;
  for (let i = 1; i < points.length; i++) {
    distanceM += map.distance(points[i - 1], points[i]);
  }

  return (
    <>
      <Polyline positions={points} pathOptions={{ color: '#1B5E20', weight: 3 }} />
      {points.map((p, i) => (
        <CircleMarker key={i} center={p} radius={4} pathOptions={{ color: '#1B5E20', fillColor: '#fff', fillOpacity: 1 }} />
      ))}
      <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[1000] bg-white dark:bg-gray-900 shadow-lg rounded-lg px-3 py-2 text-sm font-medium">
        Distance: {(distanceM / 1000).toFixed(2)} km ({Math.round(distanceM)} m) — click to add points
      </div>
    </>
  );
}

const emptyFilters = {
  region: '', penro: '', district: '', cenro: '', muniCity: '',
  typeLd: '', status: '', dateIssdFrom: '', dateIssdTo: '',
  dateExpyFrom: '', dateExpyTo: '', q: '',
  hasPhotos: '', hasGps: '', inspectionStatus: '',
};

export default function GeoTrackingPage() {
  const [filters, setFilters] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const [showFilters, setShowFilters] = useState(true);
  const [detailId, setDetailId] = useState(null);
  const [satellite, setSatellite] = useState(false);
  const [heatmap, setHeatmap] = useState(false);
  const [measure, setMeasure] = useState(false);
  const [editPermit, setEditPermit] = useState(null);
  const [renewPermit, setRenewPermit] = useState(null);
  const [emailPermit, setEmailPermit] = useState(null);
  const mapWrapRef = useRef(null);

  const queryParams = useMemo(() => {
    const p = {};
    Object.entries(applied).forEach(([k, v]) => {
      if (v) p[k] = v;
    });
    return p;
  }, [applied]);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['mapFilter', queryParams],
    queryFn: () => mapAPI.filter(queryParams).then((r) => r.data.data),
  });

  const permits = data?.permits || [];
  const stats = data?.stats;
  const analytics = data?.analytics;
  const filterOpts = data?.filters || {};

  const applyFilters = () => setApplied({ ...filters });
  const clearFilters = () => {
    setFilters(emptyFilters);
    setApplied(emptyFilters);
  };

  const toggleFullscreen = () => {
    const el = mapWrapRef.current;
    if (!el) return;
    if (!document.fullscreenElement) el.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  const printMap = () => window.print();

  const handleExport = async (type) => {
    try {
      if (type === 'excel') {
        const res = await mapAPI.exportExcel(queryParams);
        downloadBlob(res.data, 'map-locations.xlsx');
      } else if (type === 'geojson') {
        const res = await mapAPI.exportGeoJSON(queryParams);
        const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/geo+json' });
        downloadBlob(blob, 'map-locations.geojson');
      } else {
        const res = await mapAPI.exportKML(queryParams);
        downloadBlob(res.data, 'map-locations.kml');
      }
      toast.success('Export ready');
    } catch {
      toast.error('Export failed');
    }
  };

  const openGoogleMaps = (lat, lng) => {
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
  };

  const emailMutation = useMutation({
    mutationFn: () => permitAPI.sendEmail(emailPermit.id),
    onSuccess: () => {
      toast.success('Email sent');
      setEmailPermit(null);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Email failed'),
  });

  const chartOpts = { responsive: true, plugins: { legend: { display: false } } };

  return (
    <div className="space-y-4 -mx-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Geo Tracking</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Monitor all registered permits on an interactive GIS map
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary text-sm" onClick={() => setShowFilters((s) => !s)}>
            <AdjustmentsHorizontalIcon className="w-4 h-4 inline mr-1" />
            Filters
          </button>
          <button type="button" className="btn-secondary text-sm" onClick={() => setSatellite((s) => !s)}>
            <MapIcon className="w-4 h-4 inline mr-1" />
            {satellite ? 'Street' : 'Satellite'}
          </button>
          <button type="button" className={`btn-secondary text-sm ${heatmap ? 'ring-2 ring-primary' : ''}`} onClick={() => setHeatmap((s) => !s)}>
            <FireIcon className="w-4 h-4 inline mr-1" />
            Heatmap
          </button>
          <button type="button" className={`btn-secondary text-sm ${measure ? 'ring-2 ring-primary' : ''}`} onClick={() => setMeasure((s) => !s)}>
            Measure
          </button>
          <button type="button" className="btn-secondary text-sm" onClick={toggleFullscreen}>
            Fullscreen
          </button>
          <button type="button" className="btn-secondary text-sm" onClick={printMap}>
            <PrinterIcon className="w-4 h-4 inline mr-1" />
            Print
          </button>
          <div className="relative group">
            <button type="button" className="btn-primary text-sm">
              <ArrowDownTrayIcon className="w-4 h-4 inline mr-1" />
              Export
            </button>
            <div className="hidden group-hover:block absolute right-0 mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-20 min-w-[140px]">
              <button type="button" className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800" onClick={() => handleExport('excel')}>Excel</button>
              <button type="button" className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800" onClick={() => handleExport('geojson')}>GeoJSON</button>
              <button type="button" className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800" onClick={() => handleExport('kml')}>KML</button>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard title="Total Permits" value={stats?.total ?? 0} color="green" />
          <StatCard title="Active" value={stats?.active ?? 0} color="blue" />
          <StatCard title="Expired" value={stats?.expired ?? 0} color="red" />
          <StatCard title="Expiring Soon" value={stats?.expiringSoon ?? 0} color="yellow" />
          <StatCard title="Renewed" value={stats?.renewed ?? 0} color="indigo" />
          <StatCard title="Cancelled" value={stats?.cancelled ?? 0} color="purple" />
        </div>
      )}
      {!isLoading && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard title="Uploaded Photos" value={stats?.totalPhotos ?? 0} color="green" />
          <StatCard title="Without Photos" value={stats?.permitsWithoutPhotos ?? 0} color="yellow" />
          <StatCard title="Inspection Photos" value={stats?.inspectionPhotos ?? 0} color="indigo" />
          <StatCard title="On Map" value={permits.length} color="blue" />
        </div>
      )}

      {/* Filters */}
      {showFilters && (
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <MagnifyingGlassIcon className="w-5 h-5 text-gray-400" />
            <input
              className="input flex-1"
              placeholder="Search permit no, holder, proprietor, municipality, district…"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
            />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {[
              ['region', 'Region', filterOpts.regions],
              ['penro', 'PENRO', filterOpts.penros],
              ['district', 'District', filterOpts.districts],
              ['cenro', 'CENRO', filterOpts.cenros],
              ['muniCity', 'Municipality', filterOpts.municipalities],
              ['typeLd', 'Land Type', filterOpts.landTypes],
              ['status', 'Status', filterOpts.statuses],
            ].map(([key, label, opts]) => (
              <select
                key={key}
                className="input text-sm"
                value={filters[key]}
                onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}
              >
                <option value="">{label}</option>
                {(opts || []).map((o) => (
                  <option key={o} value={o}>{key === 'status' ? getStatusLabel(o) : o}</option>
                ))}
              </select>
            ))}
            <input type="date" className="input text-sm" title="Issue from" value={filters.dateIssdFrom} onChange={(e) => setFilters((f) => ({ ...f, dateIssdFrom: e.target.value }))} />
            <input type="date" className="input text-sm" title="Issue to" value={filters.dateIssdTo} onChange={(e) => setFilters((f) => ({ ...f, dateIssdTo: e.target.value }))} />
            <input type="date" className="input text-sm" title="Expiry from" value={filters.dateExpyFrom} onChange={(e) => setFilters((f) => ({ ...f, dateExpyFrom: e.target.value }))} />
            <input type="date" className="input text-sm" title="Expiry to" value={filters.dateExpyTo} onChange={(e) => setFilters((f) => ({ ...f, dateExpyTo: e.target.value }))} />
            <select className="input text-sm" value={filters.hasPhotos} onChange={(e) => setFilters((f) => ({ ...f, hasPhotos: e.target.value }))}>
              <option value="">Photos</option>
              <option value="true">Has Photos</option>
              <option value="false">No Photos</option>
            </select>
            <select className="input text-sm" value={filters.hasGps} onChange={(e) => setFilters((f) => ({ ...f, hasGps: e.target.value }))}>
              <option value="">GPS</option>
              <option value="true">Has GPS</option>
              <option value="false">No GPS</option>
            </select>
            <select className="input text-sm" value={filters.inspectionStatus} onChange={(e) => setFilters((f) => ({ ...f, inspectionStatus: e.target.value }))}>
              <option value="">Inspection</option>
              <option value="has_inspection">Has Inspection</option>
              <option value="no_inspection">No Inspection</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-primary text-sm" onClick={applyFilters}>Apply Filters</button>
            <button type="button" className="btn-secondary text-sm" onClick={clearFilters}>Clear</button>
            <span className="text-sm text-gray-500 self-center ml-auto">{permits.length} locations on map</span>
          </div>
        </div>
      )}

      {/* Map */}
      <div ref={mapWrapRef} className="relative card p-0 overflow-hidden h-[620px] print:h-[900px]">
        <MapContainer center={[12.8797, 121.774]} zoom={6} className="h-full w-full z-0" scrollWheelZoom>
          <TileLayer
            attribution={satellite ? '&copy; Esri' : '&copy; OpenStreetMap'}
            url={
              satellite
                ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
                : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
            }
          />
          <FitBounds permits={permits} />
          <HeatLayer permits={permits} enabled={heatmap} />
          <MeasureTool active={measure} />
          <MarkerClusterGroup chunkedLoading showCoverageOnHover={false}>
            {permits.map((p) => (
              <Marker
                key={p.id}
                position={[p.latitude, p.longitude]}
                icon={makeIcon(p.mapStatus || p.status, {
                  approximate: p.approximate,
                  hasPhotos: p.hasPhotos,
                  hasInspection: p.hasInspection,
                })}
              >
                <Popup minWidth={300} maxWidth={360}>
                  <div className="text-sm space-y-1.5">
                    {p.primaryPhoto?.mediumPath || p.primaryPhoto?.thumbPath ? (
                      <img
                        src={mediaUrl(p.primaryPhoto.mediumPath || p.primaryPhoto.thumbPath)}
                        alt="Primary"
                        className="w-full h-32 object-cover rounded"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : null}
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-base">{p.permNo}</p>
                      {p.approximate && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                          Approximate Location
                        </span>
                      )}
                    </div>
                    <p><span className="text-gray-500">Holder:</span> {p.permHoldr || 'N/A'}</p>
                    <p><span className="text-gray-500">Status:</span> {getStatusLabel(p.mapStatus || p.status)}</p>
                    <p><span className="text-gray-500">Municipality:</span> {p.muniCity || 'N/A'}</p>
                    <p><span className="text-gray-500">District:</span> {p.district || 'N/A'}</p>
                    <p><span className="text-gray-500">Issued:</span> {formatDate(p.dateIssd)}</p>
                    <p><span className="text-gray-500">Expires:</span> {formatDate(p.dateExpy)}</p>
                    <div className="grid grid-cols-2 gap-1.5 pt-2">
                      <button type="button" className="btn-primary text-xs py-1.5" onClick={() => setDetailId(p.id)}>View Permit</button>
                      <button type="button" className="btn-secondary text-xs py-1.5" onClick={() => setDetailId(p.id)}>View Gallery</button>
                      <button type="button" className="btn-secondary text-xs py-1.5" onClick={() => setEditPermit(p)}>Edit Permit</button>
                      <button type="button" className="btn-secondary text-xs py-1.5" onClick={() => setRenewPermit(p)}>Renew Permit</button>
                      <button type="button" className="btn-secondary text-xs py-1.5" onClick={() => setEmailPermit(p)}>Send Email</button>
                      <button
                        type="button"
                        className="btn-secondary text-xs py-1.5"
                        onClick={() => openGoogleMaps(p.latitude, p.longitude)}
                      >
                        Google Maps
                      </button>
                      <a
                        className="btn-secondary text-xs py-1.5 text-center col-span-2"
                        href={`https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=16/${p.latitude}/${p.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        OpenStreetMap
                      </a>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MarkerClusterGroup>
        </MapContainer>

        {/* Legend */}
        <div className="absolute bottom-4 left-4 z-[1000] bg-white/95 dark:bg-gray-900/95 backdrop-blur rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 p-3 text-xs space-y-1.5">
          <p className="font-semibold text-sm mb-1">Legend</p>
          {[
            ['ACTIVE', 'Active'],
            ['EXPIRING_SOON', 'Expiring Soon'],
            ['EXPIRED', 'Expired'],
            ['CANCELLED', 'Cancelled'],
            ['RENEWED', 'Renewed'],
          ].map(([key, label]) => (
            <div key={key} className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full border border-white shadow" style={{ background: STATUS_COLOR[key] }} />
              {label}
            </div>
          ))}
          <div className="flex items-center gap-2 pt-1 border-t border-gray-100 dark:border-gray-800">
            <span className="w-3 h-3 rounded-full border-2 border-dashed border-amber-400" />
            Approximate Location
          </div>
        </div>
      </div>

      {/* Analytics */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="card">
            <h3 className="font-semibold mb-3">Permits by Region</h3>
            <Bar
              data={{
                labels: analytics.byRegion.map((x) => x.label),
                datasets: [{ data: analytics.byRegion.map((x) => x.count), backgroundColor: '#2E7D32' }],
              }}
              options={chartOpts}
            />
          </div>
          <div className="card">
            <h3 className="font-semibold mb-3">Permits by Municipality</h3>
            <Bar
              data={{
                labels: analytics.byMunicipality.map((x) => x.label),
                datasets: [{ data: analytics.byMunicipality.map((x) => x.count), backgroundColor: '#1565C0' }],
              }}
              options={chartOpts}
            />
          </div>
          <div className="card">
            <h3 className="font-semibold mb-3">Permits by Land Type</h3>
            <Doughnut
              data={{
                labels: analytics.byLandType.map((x) => x.label),
                datasets: [{
                  data: analytics.byLandType.map((x) => x.count),
                  backgroundColor: ['#2E7D32', '#1565C0', '#E65100', '#6A1B9A', '#00838F', '#C62828'],
                }],
              }}
              options={{ responsive: true, plugins: { legend: { position: 'bottom' } } }}
            />
          </div>
          <div className="card">
            <h3 className="font-semibold mb-3">Expired by District</h3>
            <Bar
              data={{
                labels: analytics.expiredByDistrict.map((x) => x.label),
                datasets: [{ data: analytics.expiredByDistrict.map((x) => x.count), backgroundColor: '#C62828' }],
              }}
              options={chartOpts}
            />
          </div>
        </div>
      )}

      <GeoDetailDrawer
        permitId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(p) => { setDetailId(null); setEditPermit(p); }}
        onRenew={(p) => { setDetailId(null); setRenewPermit(p); }}
        onEmail={(p) => { setDetailId(null); setEmailPermit(p); }}
      />

      <Modal isOpen={!!editPermit} onClose={() => setEditPermit(null)} title="Edit Permit" size="2xl">
        {editPermit && (
          <PermitForm
            key={editPermit.id}
            permit={editPermit}
            onSuccess={() => { setEditPermit(null); refetch(); }}
          />
        )}
      </Modal>

      <RenewPermitModal
        isOpen={!!renewPermit}
        onClose={() => setRenewPermit(null)}
        permit={renewPermit}
        onSuccess={() => { setRenewPermit(null); refetch(); }}
      />

      <SendEmailModal
        isOpen={!!emailPermit}
        onClose={() => setEmailPermit(null)}
        permit={emailPermit}
        loading={emailMutation.isPending}
        onConfirm={() => emailMutation.mutate()}
      />
    </div>
  );
}
