import { Router } from 'express';
import * as permitCtrl from '../controllers/permitController.js';
import * as photoCtrl from '../controllers/photoController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';
import { uploadExcel, uploadPhotos } from '../middlewares/upload.js';
import { validate, permitSchema, renewPermitSchema } from '../utils/validators.js';

const router = Router();

// Public QR verification
router.get('/verify/:permNo', permitCtrl.verifyPermit);

router.use(authenticate);

// Client can view own permits
router.get('/', districtFilter, permitCtrl.getPermits);
router.get('/search', districtFilter, permitCtrl.globalSearch);
router.get('/filters', districtFilter, permitCtrl.getFilterOptions);
router.get('/export', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, permitCtrl.exportExcel);
router.get('/:id', permitCtrl.getPermit);
router.get('/:id/qr', permitCtrl.generateQR);
router.get('/:id/renewal-history', permitCtrl.getRenewalHistory);
router.get('/:id/timeline', permitCtrl.getTimeline);
router.get('/:id/photos', photoCtrl.getPhotos);

// Admin only
router.post('/', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, validate(permitSchema), permitCtrl.createPermit);
router.put('/:id', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), validate(permitSchema.partial()), permitCtrl.updatePermit);
router.delete('/:id', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), permitCtrl.deletePermit);
router.post('/bulk-delete', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), permitCtrl.bulkDelete);
router.post('/import', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), uploadExcel.single('file'), permitCtrl.importExcel);
router.post('/:id/renew', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), validate(renewPermitSchema), permitCtrl.renewPermit);
router.post('/:id/send-email', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), permitCtrl.sendEmailReminder);
router.post(
  '/:id/photos',
  authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'),
  uploadPhotos.array('photos', 20),
  photoCtrl.requirePhotoCoordsOrMap,
  photoCtrl.uploadPhotos
);

export default router;
