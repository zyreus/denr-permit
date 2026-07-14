import { Router } from 'express';
import * as dashboardCtrl from '../controllers/dashboardController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);

router.get('/admin', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, dashboardCtrl.getAdminDashboard);
router.get('/client', authorize('CLIENT'), dashboardCtrl.getClientDashboard);
router.get('/notifications', dashboardCtrl.getNotifications);
router.get('/audit-logs', authorize('SUPER_ADMIN'), dashboardCtrl.getAuditLogs);

export default router;
