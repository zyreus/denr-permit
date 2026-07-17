import { Router } from 'express';
import authRoutes from './authRoutes.js';
import permitRoutes from './permitRoutes.js';
import collectionRoutes from './collectionRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import reportRoutes from './reportRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import inAppNotificationRoutes from './inAppNotificationRoutes.js';
import mapRoutes from './mapRoutes.js';
import photoRoutes from './photoRoutes.js';
import userRoutes from './userRoutes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ success: true, message: 'DENR Permit System API is running', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/permits', permitRoutes);
router.use('/collections', collectionRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/', inAppNotificationRoutes);
router.use('/map', mapRoutes);
router.use('/photos', photoRoutes);
router.use('/users', userRoutes);

export default router;
