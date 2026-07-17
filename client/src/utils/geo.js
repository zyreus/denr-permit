import proj4 from 'proj4';

proj4.defs('EPSG:32650', '+proj=utm +zone=50 +datum=WGS84 +units=m +no_defs');
proj4.defs('EPSG:32651', '+proj=utm +zone=51 +datum=WGS84 +units=m +no_defs');
proj4.defs('EPSG:32652', '+proj=utm +zone=52 +datum=WGS84 +units=m +no_defs');

export const guessUtmZone = (lng) => {
  if (lng < 120) return 50;
  if (lng >= 126) return 52;
  return 51;
};

export const latLngToUtm = (latitude, longitude) => {
  const zone = guessUtmZone(longitude);
  const [easting, northing] = proj4('WGS84', `EPSG:326${zone}`, [longitude, latitude]);
  return {
    eastings: String(Math.round(easting * 100) / 100),
    northings: String(Math.round(northing * 100) / 100),
    zone,
  };
};

export const utmToLatLng = (easting, northing, zone = 51) => {
  const [longitude, latitude] = proj4(`EPSG:326${zone}`, 'WGS84', [easting, northing]);
  return { latitude, longitude };
};
