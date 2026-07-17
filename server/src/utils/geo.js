import proj4 from 'proj4';

// Philippines common UTM zones (WGS84)
proj4.defs('EPSG:32650', '+proj=utm +zone=50 +datum=WGS84 +units=m +no_defs +type=crs');
proj4.defs('EPSG:32651', '+proj=utm +zone=51 +datum=WGS84 +units=m +no_defs +type=crs');
proj4.defs('EPSG:32652', '+proj=utm +zone=52 +datum=WGS84 +units=m +no_defs +type=crs');

/**
 * Detect if values look like lat/lng already, or UTM meters.
 */
export const parseCoordPair = (northings, eastings) => {
  const n = parseFloat(String(northings ?? '').replace(/,/g, '').trim());
  const e = parseFloat(String(eastings ?? '').replace(/,/g, '').trim());
  if (!Number.isFinite(n) || !Number.isFinite(e)) return null;
  return { northings: n, eastings: e };
};

export const looksLikeLatLng = (northings, eastings) => {
  // Convention in this system: northings ≈ lat, eastings ≈ lng when already geographic
  return Math.abs(northings) <= 90 && Math.abs(eastings) <= 180;
};

/**
 * Guess UTM zone for Philippines from easting (or default 51).
 */
export const guessUtmZone = (easting) => {
  // Rough midpoint eastings: zone 50 west PH, 51 central, 52 east
  if (easting < 300000) return 50;
  if (easting > 800000) return 52;
  return 51;
};

export const utmToLatLng = (easting, northing, zone = 51) => {
  const epsg = `EPSG:326${zone}`;
  const [longitude, latitude] = proj4(epsg, 'WGS84', [easting, northing]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
};

export const latLngToUtm = (latitude, longitude, zone = 51) => {
  const epsg = `EPSG:326${zone}`;
  const [easting, northing] = proj4('WGS84', epsg, [longitude, latitude]);
  return {
    eastings: String(Math.round(easting * 100) / 100),
    northings: String(Math.round(northing * 100) / 100),
    zone,
  };
};

/**
 * Convert stored permit northings/eastings to WGS84 lat/lng.
 */
export const resolveCoordinates = (northings, eastings) => {
  const pair = parseCoordPair(northings, eastings);
  if (!pair) return null;

  if (looksLikeLatLng(pair.northings, pair.eastings)) {
    return {
      latitude: pair.northings,
      longitude: pair.eastings,
      source: 'GEOGRAPHIC',
    };
  }

  const zone = guessUtmZone(pair.eastings);
  const converted = utmToLatLng(pair.eastings, pair.northings, zone);
  if (!converted) return null;

  // Sanity: Philippines bounding box-ish
  if (converted.latitude < 4 || converted.latitude > 22 || converted.longitude < 116 || converted.longitude > 127) {
    // Try adjacent zones
    for (const z of [50, 51, 52].filter((x) => x !== zone)) {
      const retry = utmToLatLng(pair.eastings, pair.northings, z);
      if (retry && retry.latitude >= 4 && retry.latitude <= 22 && retry.longitude >= 116 && retry.longitude <= 127) {
        return { ...retry, source: 'UTM', zone: z };
      }
    }
  }

  return { ...converted, source: 'UTM', zone };
};

export const haversineDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

/**
 * Geocode municipality + PSGC via Nominatim (OpenStreetMap).
 */
export const geocodeMunicipality = async ({ muniCity, psgc, district, region }) => {
  const queryParts = [muniCity, district, region, 'Philippines'].filter(Boolean);
  if (!queryParts.length) return null;

  const q = encodeURIComponent(queryParts.join(', '));
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ph&q=${q}`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'DENR-Permit-System/1.0 (geo-tracking)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.[0]) return null;
    return {
      latitude: parseFloat(data[0].lat),
      longitude: parseFloat(data[0].lon),
      source: 'GEOCODED',
      psgc: psgc || null,
    };
  } catch {
    return null;
  }
};
