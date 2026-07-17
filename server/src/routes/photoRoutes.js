import { Router } from 'express';
import * as photoCtrl from '../controllers/photoController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);

router.get(
  '/stats',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  districtFilter,
  photoCtrl.getStats
);

router.get(
  '/search',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  districtFilter,
  photoCtrl.searchPhotos
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  photoCtrl.deletePhoto
);

router.patch(
  '/:id/primary',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  photoCtrl.setPrimary
);

export default router;
