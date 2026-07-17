import * as mapService from '../services/mapService.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

export const getPermits = asyncHandler(async (req, res) => {
  const data = await mapService.getMapPermits(req.query, req.districtFilter);
  sendSuccess(res, data);
});

export const filterPermits = asyncHandler(async (req, res) => {
  const [permits, stats, analytics, filters] = await Promise.all([
    mapService.getMapPermits(req.query, req.districtFilter),
    mapService.getMapStats(req.query, req.districtFilter),
    mapService.getMapAnalytics(req.query, req.districtFilter),
    mapService.getMapFilterOptions(req.districtFilter),
  ]);
  sendSuccess(res, { permits, stats, analytics, filters });
});

export const getStats = asyncHandler(async (req, res) => {
  const data = await mapService.getMapStats(req.query, req.districtFilter);
  sendSuccess(res, data);
});

export const getAnalytics = asyncHandler(async (req, res) => {
  const data = await mapService.getMapAnalytics(req.query, req.districtFilter);
  sendSuccess(res, data);
});

export const getFilterOptions = asyncHandler(async (req, res) => {
  const data = await mapService.getMapFilterOptions(req.districtFilter);
  sendSuccess(res, data);
});

export const getPermitDetail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.permitId, 10);
  const data = await mapService.getMapPermitDetail(id, req.districtFilter);
  sendSuccess(res, data);
});

export const exportExcel = asyncHandler(async (req, res) => {
  const buffer = await mapService.exportMapExcel(req.query, req.districtFilter);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=map-locations.xlsx');
  res.send(buffer);
});

export const exportGeoJSON = asyncHandler(async (req, res) => {
  const data = await mapService.exportMapGeoJSON(req.query, req.districtFilter);
  res.setHeader('Content-Type', 'application/geo+json');
  res.setHeader('Content-Disposition', 'attachment; filename=map-locations.geojson');
  res.json(data);
});

export const exportKML = asyncHandler(async (req, res) => {
  const kml = await mapService.exportMapKML(req.query, req.districtFilter);
  res.setHeader('Content-Type', 'application/vnd.google-earth.kml+xml');
  res.setHeader('Content-Disposition', 'attachment; filename=map-locations.kml');
  res.send(kml);
});
