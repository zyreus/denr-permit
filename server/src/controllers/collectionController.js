import * as collectionService from '../services/collectionService.js';
import { asyncHandler, sendSuccess, sendPaginated, AppError } from '../utils/response.js';

export const getCollections = asyncHandler(async (req, res) => {
  const result = await collectionService.getCollections(req.query, req.districtFilter);
  sendPaginated(res, result.collections, result.pagination);
});

export const getCollection = asyncHandler(async (req, res) => {
  const collection = await collectionService.getCollectionById(req.params.id);
  sendSuccess(res, collection);
});

export const createCollection = asyncHandler(async (req, res) => {
  const collection = await collectionService.createCollection(req.body, req.user, req.ip);
  sendSuccess(res, collection, 'Collection recorded', 201);
});

export const updateCollection = asyncHandler(async (req, res) => {
  const collection = await collectionService.updateCollection(req.params.id, req.body, req.user, req.ip);
  sendSuccess(res, collection, 'Collection updated');
});

export const deleteCollection = asyncHandler(async (req, res) => {
  await collectionService.deleteCollection(req.params.id, req.user, req.ip);
  sendSuccess(res, null, 'Collection deleted');
});

export const getStats = asyncHandler(async (req, res) => {
  const stats = await collectionService.getCollectionStats(req.districtFilter);
  sendSuccess(res, stats);
});

export const getMonthlyChart = asyncHandler(async (req, res) => {
  const data = await collectionService.getMonthlyCollectionChart(req.districtFilter, req.query.year);
  sendSuccess(res, data);
});

export const exportExcel = asyncHandler(async (req, res) => {
  const buffer = await collectionService.exportCollectionsToExcel(req.query, req.districtFilter);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=collections.xlsx');
  res.send(buffer);
});
