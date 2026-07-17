import * as photoService from '../services/photoService.js';
import { asyncHandler, sendSuccess, AppError } from '../utils/response.js';

export const uploadPhotos = asyncHandler(async (req, res) => {
  const permitId = parseInt(req.params.id, 10);
  const photos = await photoService.uploadPermitPhotos({
    permitId,
    files: req.files,
    user: req.user,
    description: req.body.description,
    latitude: req.body.latitude,
    longitude: req.body.longitude,
    northings: req.body.northings,
    eastings: req.body.eastings,
    capturedAt: req.body.capturedAt,
    category: req.body.category || 'ESTABLISHMENT',
    updatePermitLocation: req.body.updatePermitLocation !== 'false',
  });
  sendSuccess(res, photos, 'Photos uploaded', 201);
});

export const getPhotos = asyncHandler(async (req, res) => {
  const permitId = parseInt(req.params.id, 10);
  const clientId = req.user.role === 'CLIENT' ? req.user.id : null;
  const photos = await photoService.getPermitPhotos(permitId, { clientId });
  sendSuccess(res, photos);
});

export const deletePhoto = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  await photoService.deletePermitPhoto(id, req.user);
  sendSuccess(res, null, 'Photo deleted');
});

export const setPrimary = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const photo = await photoService.setPrimaryPhoto(id);
  sendSuccess(res, photo, 'Primary photo updated');
});

export const getStats = asyncHandler(async (req, res) => {
  const data = await photoService.getPhotoStats(req.districtFilter);
  sendSuccess(res, data);
});

export const searchPhotos = asyncHandler(async (req, res) => {
  const data = await photoService.searchPhotos(req.query, req.districtFilter);
  sendSuccess(res, data);
});

export const requirePhotoCoordsOrMap = asyncHandler(async (req, res, next) => {
  // Soft validation helper — coords may come from EXIF; only warn via response later
  if (!req.files?.length) throw new AppError('At least one image is required', 400);
  next();
});
