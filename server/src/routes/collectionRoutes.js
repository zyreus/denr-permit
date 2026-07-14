import { Router } from 'express';
import * as collectionCtrl from '../controllers/collectionController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';
import { validate, collectionSchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate, authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter);

router.get('/', collectionCtrl.getCollections);
router.get('/stats', collectionCtrl.getStats);
router.get('/chart', collectionCtrl.getMonthlyChart);
router.get('/export', collectionCtrl.exportExcel);
router.get('/:id', collectionCtrl.getCollection);
router.post('/', validate(collectionSchema), collectionCtrl.createCollection);
router.put('/:id', validate(collectionSchema.partial()), collectionCtrl.updateCollection);
router.delete('/:id', collectionCtrl.deleteCollection);

export default router;
