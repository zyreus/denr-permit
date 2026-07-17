import { Router } from 'express';
import * as mapCtrl from '../controllers/mapController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'));
router.use(districtFilter);

router.get('/permits', mapCtrl.getPermits);
router.get('/filter', mapCtrl.filterPermits);
router.get('/stats', mapCtrl.getStats);
router.get('/analytics', mapCtrl.getAnalytics);
router.get('/filters', mapCtrl.getFilterOptions);
router.get('/export/excel', mapCtrl.exportExcel);
router.get('/export/geojson', mapCtrl.exportGeoJSON);
router.get('/export/kml', mapCtrl.exportKML);
router.get('/:permitId', mapCtrl.getPermitDetail);

export default router;
