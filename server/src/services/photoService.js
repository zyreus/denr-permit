import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import exifr from 'exifr';
import prisma from '../config/database.js';
import { AppError } from '../utils/response.js';
import { latLngToUtm, haversineDistanceMeters, resolveCoordinates } from '../utils/geo.js';
import { createAuditLog } from './auditService.js';
import { addTimelineEvent } from './timelineService.js';
import { createInAppNotification } from './inAppNotificationService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const permitsUploadRoot = path.join(__dirname, '../../uploads/permits');

const uploadsRoot = path.join(__dirname, '../../uploads');

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const toPublicPath = (absPath) => `/uploads/${path.relative(uploadsRoot, absPath).replace(/\\/g, '/')}`;

const dateFolder = () => {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return path.join(y, m, d);
};

const extractExif = async (filePath) => {
  try {
    const data = await exifr.parse(filePath, {
      gps: true,
      exif: true,
      pick: [
        'latitude', 'longitude', 'DateTimeOriginal', 'CreateDate',
        'Make', 'Model', 'GPSHPositioningError', 'GPSAccuracy',
      ],
    });
    const meta = await sharp(filePath).metadata();
    if (!data && !meta) return {};
    return {
      latitude: data?.latitude ?? null,
      longitude: data?.longitude ?? null,
      capturedAt: data?.DateTimeOriginal || data?.CreateDate || null,
      deviceMake: data?.Make || null,
      cameraModel: data?.Model || null,
      gpsAccuracy: data?.GPSHPositioningError ?? data?.GPSAccuracy ?? null,
      imageWidth: meta?.width ?? null,
      imageHeight: meta?.height ?? null,
    };
  } catch {
    return {};
  }
};

const processImages = async (inputPath, folderRel, baseName) => {
  const baseDir = path.join(permitsUploadRoot, folderRel);
  ensureDir(path.join(baseDir, 'original'));
  ensureDir(path.join(baseDir, 'thumb'));
  ensureDir(path.join(baseDir, 'medium'));
  ensureDir(path.join(baseDir, 'large'));

  // Keep original as JPEG for EXIF compatibility; serve WebP for display variants
  const originalDest = path.join(baseDir, 'original', `${baseName}.jpg`);
  const thumbDest = path.join(baseDir, 'thumb', `${baseName}.webp`);
  const mediumDest = path.join(baseDir, 'medium', `${baseName}.webp`);
  const largeDest = path.join(baseDir, 'large', `${baseName}.webp`);

  const pipeline = sharp(inputPath).rotate();

  await Promise.all([
    pipeline.clone().jpeg({ quality: 85, mozjpeg: true }).withMetadata().toFile(originalDest),
    pipeline.clone().resize(300, 300, { fit: 'cover' }).webp({ quality: 70 }).toFile(thumbDest),
    pipeline.clone().resize(800, 800, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(mediumDest),
    pipeline.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(largeDest),
  ]);

  return {
    photoPath: toPublicPath(originalDest),
    thumbPath: toPublicPath(thumbDest),
    mediumPath: toPublicPath(mediumDest),
    largePath: toPublicPath(largeDest),
  };
};

/**
 * Upload photos and optionally sync permit coordinates from first GPS photo.
 */
export const uploadPermitPhotos = async ({
  permitId,
  files,
  user,
  description,
  latitude,
  longitude,
  northings,
  eastings,
  capturedAt,
  category = 'ESTABLISHMENT',
  updatePermitLocation = true,
}) => {
  const permit = await prisma.permit.findUnique({ where: { id: permitId } });
  if (!permit) throw new AppError('Permit not found', 404);
  if (!files?.length) throw new AppError('No photos uploaded', 400);
  if (files.length > 10) throw new AppError('Maximum 10 images per upload', 400);

  const existingCount = await prisma.permitPhoto.count({ where: { permitId } });
  const created = [];
  const folderRel = dateFolder();
  let syncedLocation = false;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const baseName = `permit-${permit.permNo.replace(/[^a-zA-Z0-9_-]/g, '_')}-${Date.now()}-${i}`;
    const exif = await extractExif(file.path);
    const stats = fs.statSync(file.path);

    let lat = latitude != null && latitude !== '' ? parseFloat(latitude) : exif.latitude;
    let lng = longitude != null && longitude !== '' ? parseFloat(longitude) : exif.longitude;
    let n = northings || null;
    let e = eastings || null;

    if ((lat == null || lng == null) && n && e) {
      const resolved = resolveCoordinates(n, e);
      if (resolved) {
        lat = resolved.latitude;
        lng = resolved.longitude;
      }
    }

    if (lat != null && lng != null && (!n || !e)) {
      const utm = latLngToUtm(lat, lng);
      n = utm.northings;
      e = utm.eastings;
    }

    let distanceMeters = null;
    const permitLat = permit.latitude ?? resolveCoordinates(permit.northings, permit.eastings)?.latitude;
    const permitLng = permit.longitude ?? resolveCoordinates(permit.northings, permit.eastings)?.longitude;
    if (lat != null && lng != null && permitLat != null && permitLng != null) {
      distanceMeters = haversineDistanceMeters(permitLat, permitLng, lat, lng);
    }

    const paths = await processImages(file.path, folderRel, baseName);

    try {
      if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    } catch { /* ignore */ }

    const photo = await prisma.permitPhoto.create({
      data: {
        permitId,
        photoPath: paths.photoPath,
        photoName: file.originalname || `${baseName}.jpg`,
        thumbPath: paths.thumbPath,
        mediumPath: paths.mediumPath,
        largePath: paths.largePath,
        latitude: Number.isFinite(lat) ? lat : null,
        longitude: Number.isFinite(lng) ? lng : null,
        northings: n,
        eastings: e,
        capturedAt: capturedAt
          ? new Date(capturedAt)
          : exif.capturedAt
            ? new Date(exif.capturedAt)
            : new Date(),
        uploadedBy: user.id,
        description: description || null,
        category: category || 'ESTABLISHMENT',
        isPrimary: existingCount === 0 && i === 0,
        cameraModel: exif.cameraModel,
        deviceMake: exif.deviceMake,
        gpsAccuracy: exif.gpsAccuracy != null ? Number(exif.gpsAccuracy) : null,
        imageWidth: exif.imageWidth,
        imageHeight: exif.imageHeight,
        fileSizeBytes: stats.size,
        distanceMeters,
      },
      include: {
        uploader: { select: { id: true, fullname: true, email: true } },
      },
    });

    if (
      updatePermitLocation
      && !syncedLocation
      && Number.isFinite(lat)
      && Number.isFinite(lng)
      && (permit.latitude == null || permit.longitude == null || category === 'ESTABLISHMENT')
    ) {
      await prisma.permit.update({
        where: { id: permitId },
        data: {
          latitude: lat,
          longitude: lng,
          northings: n || permit.northings,
          eastings: e || permit.eastings,
          locationSource: 'PHOTO_EXIF',
        },
      });
      syncedLocation = true;
      await addTimelineEvent({
        permitId,
        eventType: 'LOCATION_UPDATED',
        title: 'Location updated from establishment photo GPS',
        remarks: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        user,
      });
    }

    created.push({
      ...photo,
      distanceWarning: distanceMeters != null && distanceMeters > 100,
      hasGps: lat != null && lng != null,
    });
  }

  await createAuditLog({
    action: 'UPLOAD_PHOTO',
    entityType: 'Permit',
    entityId: permitId,
    details: { message: `Uploaded ${created.length} photo(s)`, category },
    userId: user.id,
  });

  await addTimelineEvent({
    permitId,
    eventType: category?.startsWith('INSPECTION') ? 'INSPECTION' : 'PHOTO_UPLOADED',
    title: `Uploaded ${created.length} ${category || 'ESTABLISHMENT'} photo(s)`,
    remarks: description || null,
    user,
  });

  if (permit.userId && category?.startsWith('INSPECTION')) {
    await createInAppNotification({
      userId: permit.userId,
      permitId,
      title: 'Inspection Results Uploaded',
      message: `Dear ${permit.permHoldr || 'Permit Holder'},\n\nInspection photos/results have been uploaded for your permit ${permit.permNo}.\n\nPlease log in to the Client Portal to view the updates.`,
      type: 'INSPECTION_UPDATE',
      sentBy: user.fullname || 'Administrator',
    });
  }

  return created;
};

export const getPermitPhotos = async (permitId, { clientId = null, category = null } = {}) => {
  const permit = await prisma.permit.findUnique({ where: { id: permitId } });
  if (!permit) throw new AppError('Permit not found', 404);
  if (clientId != null && permit.userId !== clientId) {
    throw new AppError('Access denied', 403);
  }

  const where = { permitId };
  if (clientId != null) where.isApproved = true;
  if (category) where.category = category;

  return prisma.permitPhoto.findMany({
    where,
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    include: { uploader: { select: { id: true, fullname: true, email: true } } },
  });
};

export const deletePermitPhoto = async (photoId, user) => {
  const photo = await prisma.permitPhoto.findUnique({ where: { id: photoId } });
  if (!photo) throw new AppError('Photo not found', 404);

  const paths = [photo.photoPath, photo.thumbPath, photo.mediumPath, photo.largePath].filter(Boolean);
  for (const p of paths) {
    const abs = path.join(__dirname, '../..', p.replace(/^\//, ''));
    if (fs.existsSync(abs)) {
      try { fs.unlinkSync(abs); } catch { /* ignore */ }
    }
  }

  await prisma.permitPhoto.delete({ where: { id: photoId } });

  if (photo.isPrimary) {
    const next = await prisma.permitPhoto.findFirst({
      where: { permitId: photo.permitId },
      orderBy: { createdAt: 'desc' },
    });
    if (next) {
      await prisma.permitPhoto.update({ where: { id: next.id }, data: { isPrimary: true } });
    }
  }

  await createAuditLog({
    action: 'DELETE_PHOTO',
    entityType: 'PermitPhoto',
    entityId: photoId,
    details: { message: `Deleted photo ${photo.photoName}` },
    userId: user.id,
  });

  return { deleted: true };
};

export const setPrimaryPhoto = async (photoId) => {
  const photo = await prisma.permitPhoto.findUnique({ where: { id: photoId } });
  if (!photo) throw new AppError('Photo not found', 404);

  await prisma.$transaction([
    prisma.permitPhoto.updateMany({
      where: { permitId: photo.permitId },
      data: { isPrimary: false },
    }),
    prisma.permitPhoto.update({
      where: { id: photoId },
      data: { isPrimary: true },
    }),
  ]);

  return prisma.permitPhoto.findUnique({
    where: { id: photoId },
    include: { uploader: { select: { id: true, fullname: true, email: true } } },
  });
};

export const getPhotoStats = async (districtFilter) => {
  const permitWhere = districtFilter ? { district: districtFilter } : {};
  const photoWhere = districtFilter ? { permit: { district: districtFilter } } : {};

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [total, today, inspectionPhotos, permitsWithPhotos, withGps, withoutGps, recent] = await Promise.all([
    prisma.permitPhoto.count({ where: photoWhere }),
    prisma.permitPhoto.count({ where: { ...photoWhere, createdAt: { gte: startOfDay } } }),
    prisma.permitPhoto.count({
      where: {
        ...photoWhere,
        category: { in: ['INSPECTION_BEFORE', 'INSPECTION_AFTER', 'VIOLATION'] },
      },
    }),
    prisma.permit.findMany({
      where: { ...permitWhere, photos: { some: {} } },
      select: { id: true },
    }),
    prisma.permit.count({
      where: { ...permitWhere, latitude: { not: null }, longitude: { not: null } },
    }),
    prisma.permit.count({
      where: {
        ...permitWhere,
        OR: [{ latitude: null }, { longitude: null }],
      },
    }),
    prisma.permitPhoto.findMany({
      where: photoWhere,
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: {
        permit: { select: { permNo: true, permHoldr: true, muniCity: true, district: true } },
        uploader: { select: { fullname: true } },
      },
    }),
  ]);

  const totalPermits = await prisma.permit.count({ where: permitWhere });
  const markers = await prisma.permit.count({
    where: {
      ...permitWhere,
      OR: [
        { AND: [{ latitude: { not: null } }, { longitude: { not: null } }] },
        { AND: [{ northings: { not: null } }, { eastings: { not: null } }] },
      ],
    },
  });

  return {
    totalGisMarkers: markers,
    totalGeotaggedPhotos: total,
    photosUploadedToday: today,
    inspectionPhotos,
    permitsWithoutPhotos: totalPermits - permitsWithPhotos.length,
    permitsWithGps: withGps,
    permitsMissingGps: withoutGps,
    recentlyUploaded: recent,
  };
};

export const searchPhotos = async (query = {}, districtFilter) => {
  const where = {};
  if (districtFilter) where.permit = { district: districtFilter };

  const {
    q, region, penro, district, muniCity, hasGps, dateFrom, dateTo, uploader, category,
  } = query;

  const permitFilter = { ...(where.permit || {}) };
  if (region) permitFilter.region = region;
  if (penro) permitFilter.penro = penro;
  if (district) permitFilter.district = district;
  if (muniCity) permitFilter.muniCity = muniCity;

  if (q?.trim()) {
    const term = q.trim();
    permitFilter.OR = [
      { permNo: { contains: term } },
      { permHoldr: { contains: term } },
      { muniCity: { contains: term } },
      { district: { contains: term } },
    ];
  }

  where.permit = permitFilter;
  if (category) where.category = category;

  if (hasGps === 'true') {
    where.latitude = { not: null };
    where.longitude = { not: null };
  } else if (hasGps === 'false') {
    where.OR = [{ latitude: null }, { longitude: null }];
  }

  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) where.createdAt.gte = new Date(dateFrom);
    if (dateTo) where.createdAt.lte = new Date(dateTo);
  }

  if (uploader) {
    where.uploader = { fullname: { contains: uploader } };
  }

  return prisma.permitPhoto.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: {
      permit: {
        select: {
          id: true, permNo: true, permHoldr: true, muniCity: true, district: true, region: true,
        },
      },
      uploader: { select: { id: true, fullname: true, email: true } },
    },
  });
};
