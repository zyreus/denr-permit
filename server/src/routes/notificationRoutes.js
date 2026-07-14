import { Router } from 'express';
import * as notificationCtrl from '../controllers/notificationController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);

router.get('/logs', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, notificationCtrl.getLogs);
router.get('/stats', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, notificationCtrl.getStats);

export default router;
