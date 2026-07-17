import prisma from '../config/database.js';
import { AppError } from '../utils/response.js';
import { resolveCoordinates, geocodeMunicipality } from '../utils/geo.js';
import * as XLSX from 'xlsx';

const mapSelect = {
  id: true,
  permNo: true,
  permHoldr: true,
  proprietor: true,
  typeLd: true,
  status: true,
  region: true,
  penro: true,
  district: true,
  cenro: true,
  muniCity: true,
  psgc: true,
  capDr: true,
  dateIssd: true,
  dateExpy: true,
  northings: true,
  eastings: true,
  latitude: true,
  longitude: true,
  locationSource: true,
  remarks: true,
  userId: true,
  user: { select: { id: true, fullname: true, email: true, contactNumber: true } },
  photos: {
    where: { isPrimary: true },
    take: 1,
    select: {
      id: true,
      photoPath: true,
      thumbPath: true,
      mediumPath: true,
      latitude: true,
      longitude: true,
      description: true,
      capturedAt: true,
      category: true,
    },
  },
  _count: {
    select: {
      photos: true,
      renewalHistory: true,
    },
  },
};

const buildWhere = (query = {}, districtFilter) => {
  const where = {};
  if (districtFilter) where.district = districtFilter;

  const {
    region, penro, district, cenro, muniCity, typeLd, status,
    dateIssdFrom, dateIssdTo, dateExpyFrom, dateExpyTo, q,
    hasPhotos, hasGps, inspectionStatus,
  } = query;

  if (region) where.region = region;
  if (penro) where.penro = penro;
  if (district) where.district = district;
  if (cenro) where.cenro = cenro;
  if (muniCity) where.muniCity = muniCity;
  if (typeLd) where.typeLd = typeLd;
  if (status) where.status = status;

  if (dateIssdFrom || dateIssdTo) {
    where.dateIssd = {};
    if (dateIssdFrom) where.dateIssd.gte = new Date(dateIssdFrom);
    if (dateIssdTo) where.dateIssd.lte = new Date(dateIssdTo);
  }
  if (dateExpyFrom || dateExpyTo) {
    where.dateExpy = {};
    if (dateExpyFrom) where.dateExpy.gte = new Date(dateExpyFrom);
    if (dateExpyTo) where.dateExpy.lte = new Date(dateExpyTo);
  }

  if (q?.trim()) {
    const term = q.trim();
    where.OR = [
      { permNo: { contains: term } },
      { permHoldr: { contains: term } },
      { proprietor: { contains: term } },
      { muniCity: { contains: term } },
      { district: { contains: term } },
    ];
  }

  if (hasPhotos === 'true') where.photos = { some: {} };
  if (hasPhotos === 'false') where.photos = { none: {} };

  if (hasGps === 'true') {
    where.AND = [
      ...(where.AND || []),
      { latitude: { not: null } },
      { longitude: { not: null } },
    ];
  }
  if (hasGps === 'false') {
    where.OR = [
      ...(where.OR || []),
      { latitude: null },
      { longitude: null },
    ];
  }

  if (inspectionStatus === 'has_inspection') {
    where.photos = {
      some: {
        category: { in: ['INSPECTION_BEFORE', 'INSPECTION_AFTER', 'VIOLATION'] },
      },
    };
  }
  if (inspectionStatus === 'no_inspection') {
    where.photos = {
      none: {
        category: { in: ['INSPECTION_BEFORE', 'INSPECTION_AFTER', 'VIOLATION'] },
      },
    };
  }

  return where;
};

/**
 * Ensure permit has cached lat/lng; convert UTM or geocode as needed.
 */
export const ensurePermitCoordinates = async (permit, { geocode = true } = {}) => {
  if (permit.latitude != null && permit.longitude != null) {
    return {
      latitude: permit.latitude,
      longitude: permit.longitude,
      locationSource: permit.locationSource || 'CACHED',
      approximate: permit.locationSource === 'GEOCODED',
    };
  }

  const fromUtm = resolveCoordinates(permit.northings, permit.eastings);
  if (fromUtm) {
    await prisma.permit.update({
      where: { id: permit.id },
      data: {
        latitude: fromUtm.latitude,
        longitude: fromUtm.longitude,
        locationSource: fromUtm.source === 'GEOGRAPHIC' ? 'MANUAL' : 'UTM',
      },
    });
    return {
      latitude: fromUtm.latitude,
      longitude: fromUtm.longitude,
      locationSource: fromUtm.source === 'GEOGRAPHIC' ? 'MANUAL' : 'UTM',
      approximate: false,
    };
  }

  if (geocode && (permit.muniCity || permit.psgc)) {
    const geo = await geocodeMunicipality({
      muniCity: permit.muniCity,
      psgc: permit.psgc,
      district: permit.district,
      region: permit.region,
    });
    if (geo) {
      await prisma.permit.update({
        where: { id: permit.id },
        data: {
          latitude: geo.latitude,
          longitude: geo.longitude,
          locationSource: 'GEOCODED',
        },
      });
      return {
        latitude: geo.latitude,
        longitude: geo.longitude,
        locationSource: 'GEOCODED',
        approximate: true,
      };
    }
  }

  return null;
};

const decoratePermit = async (permit, { geocode = false, hasInspection = false } = {}) => {
  const coords = await ensurePermitCoordinates(permit, { geocode });
  const primaryPhoto = permit.photos?.[0] || null;
  const { photos, _count, ...rest } = permit;

  return {
    ...rest,
    client: rest.user,
    latitude: coords?.latitude ?? permit.latitude,
    longitude: coords?.longitude ?? permit.longitude,
    locationSource: coords?.locationSource ?? permit.locationSource,
    approximate: coords?.approximate ?? permit.locationSource === 'GEOCODED',
    hasLocation: Boolean(coords?.latitude != null && coords?.longitude != null),
    primaryPhoto,
    photoCount: _count?.photos ?? 0,
    hasPhotos: (_count?.photos ?? 0) > 0,
    hasInspection,
    hasRenewals: (_count?.renewalHistory ?? 0) > 0,
    mapStatus: permit.status === 'ACTIVE' && (_count?.renewalHistory ?? 0) > 0 ? 'RENEWED' : permit.status,
  };
};

export const getMapPermits = async (query = {}, districtFilter) => {
  const where = buildWhere(query, districtFilter);
  const permits = await prisma.permit.findMany({
    where,
    select: mapSelect,
    orderBy: { permNo: 'asc' },
  });

  const inspectionGroups = await prisma.permitPhoto.groupBy({
    by: ['permitId'],
    where: {
      permitId: { in: permits.map((p) => p.id) },
      category: { in: ['INSPECTION_BEFORE', 'INSPECTION_AFTER', 'VIOLATION'] },
    },
    _count: true,
  });
  const inspectionSet = new Set(inspectionGroups.map((g) => g.permitId));

  const results = [];
  for (const p of permits) {
    const decorated = await decoratePermit(p, { geocode: false, hasInspection: inspectionSet.has(p.id) });
    results.push(decorated);
  }

  const missing = results.filter((p) => !p.hasLocation && (p.muniCity || p.psgc));
  const toGeocode = missing.slice(0, 15);
  for (const item of toGeocode) {
    const fresh = permits.find((p) => p.id === item.id);
    if (!fresh) continue;
    const decorated = await decoratePermit(fresh, {
      geocode: true,
      hasInspection: inspectionSet.has(item.id),
    });
    const idx = results.findIndex((r) => r.id === item.id);
    if (idx >= 0) results[idx] = decorated;
  }

  return results.filter((p) => p.hasLocation);
};

export const getMapFilterOptions = async (districtFilter) => {
  const where = districtFilter ? { district: districtFilter } : {};
  const [regions, penros, districts, cenros, municipalities, landTypes] = await Promise.all([
    prisma.permit.findMany({ where, select: { region: true }, distinct: ['region'] }),
    prisma.permit.findMany({ where, select: { penro: true }, distinct: ['penro'] }),
    prisma.permit.findMany({ where, select: { district: true }, distinct: ['district'] }),
    prisma.permit.findMany({ where, select: { cenro: true }, distinct: ['cenro'] }),
    prisma.permit.findMany({ where, select: { muniCity: true }, distinct: ['muniCity'] }),
    prisma.permit.findMany({ where, select: { typeLd: true }, distinct: ['typeLd'] }),
  ]);

  const pick = (rows, key) => rows.map((r) => r[key]).filter(Boolean).sort();

  return {
    regions: pick(regions, 'region'),
    penros: pick(penros, 'penro'),
    districts: pick(districts, 'district'),
    cenros: pick(cenros, 'cenro'),
    municipalities: pick(municipalities, 'muniCity'),
    landTypes: pick(landTypes, 'typeLd'),
    statuses: ['ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'CANCELLED', 'RENEWED'],
  };
};

export const getMapStats = async (query = {}, districtFilter) => {
  const where = buildWhere(query, districtFilter);
  const [total, active, expired, expiringSoon, renewed, cancelled, withPhotos, photoStats] = await Promise.all([
    prisma.permit.count({ where }),
    prisma.permit.count({ where: { ...where, status: 'ACTIVE' } }),
    prisma.permit.count({ where: { ...where, status: 'EXPIRED' } }),
    prisma.permit.count({ where: { ...where, status: 'EXPIRING_SOON' } }),
    prisma.permit.count({ where: { ...where, status: 'RENEWED' } }),
    prisma.permit.count({ where: { ...where, status: 'CANCELLED' } }),
    prisma.permit.count({ where: { ...where, photos: { some: {} } } }),
    prisma.permitPhoto.count({
      where: districtFilter ? { permit: { district: districtFilter } } : {},
    }),
  ]);

  const inspectionPhotos = await prisma.permitPhoto.count({
    where: {
      ...(districtFilter ? { permit: { district: districtFilter } } : {}),
      category: { in: ['INSPECTION_BEFORE', 'INSPECTION_AFTER', 'VIOLATION'] },
    },
  });

  return {
    total,
    active,
    expired,
    expiringSoon,
    renewed,
    cancelled,
    totalPhotos: photoStats,
    permitsWithoutPhotos: total - withPhotos,
    inspectionPhotos,
  };
};

export const getMapAnalytics = async (query = {}, districtFilter) => {
  const where = buildWhere(query, districtFilter);

  const [byRegion, byMunicipality, byLandType, expiredByDistrict] = await Promise.all([
    prisma.permit.groupBy({ by: ['region'], where, _count: true, orderBy: { _count: { region: 'desc' } } }),
    prisma.permit.groupBy({ by: ['muniCity'], where, _count: true, orderBy: { _count: { muniCity: 'desc' } }, take: 15 }),
    prisma.permit.groupBy({ by: ['typeLd'], where, _count: true, orderBy: { _count: { typeLd: 'desc' } } }),
    prisma.permit.groupBy({
      by: ['district'],
      where: { ...where, status: 'EXPIRED' },
      _count: true,
      orderBy: { _count: { district: 'desc' } },
    }),
  ]);

  const mapGroup = (rows, key) =>
    rows
      .filter((r) => r[key])
      .map((r) => ({ label: r[key], count: r._count }));

  return {
    byRegion: mapGroup(byRegion, 'region'),
    byMunicipality: mapGroup(byMunicipality, 'muniCity'),
    byLandType: mapGroup(byLandType, 'typeLd'),
    expiredByDistrict: mapGroup(expiredByDistrict, 'district'),
  };
};

export const getMapPermitDetail = async (id, districtFilter) => {
  const permit = await prisma.permit.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, fullname: true, email: true, contactNumber: true, address: true } },
      collections: { orderBy: { collectionDate: 'desc' }, take: 50 },
      notificationLogs: { orderBy: { sentAt: 'desc' }, take: 50 },
      renewalHistory: { orderBy: { renewedAt: 'desc' } },
      photos: {
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
        include: { uploader: { select: { id: true, fullname: true, email: true } } },
      },
      timeline: { orderBy: { createdAt: 'desc' }, take: 100 },
    },
  });

  if (!permit) throw new AppError('Permit not found', 404);
  if (districtFilter && permit.district !== districtFilter) {
    throw new AppError('Permit not found', 404);
  }

  const coords = await ensurePermitCoordinates(permit, { geocode: true });

  // Nearest permits (simple haversine via nearby bbox approximation)
  let nearest = [];
  const lat = coords?.latitude ?? permit.latitude;
  const lng = coords?.longitude ?? permit.longitude;
  if (lat != null && lng != null) {
    const delta = 0.05;
    nearest = await prisma.permit.findMany({
      where: {
        id: { not: permit.id },
        latitude: { gte: lat - delta, lte: lat + delta },
        longitude: { gte: lng - delta, lte: lng + delta },
      },
      select: {
        id: true, permNo: true, permHoldr: true, latitude: true, longitude: true, status: true, muniCity: true,
      },
      take: 8,
    });
  }

  return {
    ...permit,
    client: permit.user,
    latitude: lat,
    longitude: lng,
    locationSource: coords?.locationSource ?? permit.locationSource,
    approximate: coords?.approximate ?? permit.locationSource === 'GEOCODED',
    hasLocation: Boolean(lat != null),
    mapStatus: permit.status === 'ACTIVE' && permit.renewalHistory.length > 0 ? 'RENEWED' : permit.status,
    nearestPermits: nearest,
  };
};

export const exportMapExcel = async (query = {}, districtFilter) => {
  const permits = await getMapPermits(query, districtFilter);
  const rows = permits.map((p) => ({
    'Permit No': p.permNo,
    Holder: p.permHoldr,
    Proprietor: p.proprietor,
    Status: p.status,
    Region: p.region,
    PENRO: p.penro,
    District: p.district,
    CENRO: p.cenro,
    Municipality: p.muniCity,
    PSGC: p.psgc,
    Latitude: p.latitude,
    Longitude: p.longitude,
    Northings: p.northings,
    Eastings: p.eastings,
    'Location Source': p.locationSource,
    Approximate: p.approximate ? 'Yes' : 'No',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Map Locations');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

export const exportMapGeoJSON = async (query = {}, districtFilter) => {
  const permits = await getMapPermits(query, districtFilter);
  return {
    type: 'FeatureCollection',
    features: permits.map((p) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [p.longitude, p.latitude],
      },
      properties: {
        id: p.id,
        permNo: p.permNo,
        permHoldr: p.permHoldr,
        proprietor: p.proprietor,
        status: p.status,
        mapStatus: p.mapStatus,
        region: p.region,
        district: p.district,
        muniCity: p.muniCity,
        typeLd: p.typeLd,
        approximate: p.approximate,
        locationSource: p.locationSource,
      },
    })),
  };
};

export const exportMapKML = async (query = {}, districtFilter) => {
  const permits = await getMapPermits(query, districtFilter);
  const placemarks = permits
    .map(
      (p) => `
    <Placemark>
      <name>${escapeXml(p.permNo)}</name>
      <description>${escapeXml(`${p.permHoldr || ''} — ${p.status}`)}</description>
      <Point><coordinates>${p.longitude},${p.latitude},0</coordinates></Point>
    </Placemark>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>DENR Permit Locations</name>
    ${placemarks}
  </Document>
</kml>`;
};

const escapeXml = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
