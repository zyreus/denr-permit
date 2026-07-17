import { Router } from 'express';
import * as ctrl from '../controllers/inAppNotificationController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);

// Client portal
router.get('/client/notifications/unread', authorize('CLIENT'), ctrl.unreadCount);
router.patch('/client/notifications/read-all', authorize('CLIENT'), ctrl.markAllRead);
router.get('/client/notifications', authorize('CLIENT'), ctrl.listMine);
router.patch('/client/notifications/:id/read', authorize('CLIENT'), ctrl.markRead);
router.delete('/client/notifications/:id', authorize('CLIENT'), ctrl.removeMine);

// Admin management
router.get(
  '/admin/notifications',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  districtFilter,
  ctrl.adminList
);
router.post(
  '/admin/notifications',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  districtFilter,
  ctrl.adminCreate
);
router.put(
  '/admin/notifications/:id',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  ctrl.adminUpdate
);
router.delete(
  '/admin/notifications/:id',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  ctrl.adminDelete
);

export default router;
