import { Router } from 'express';
import * as reportCtrl from '../controllers/reportController.js';
import { authenticate, authorize, districtFilter } from '../middlewares/auth.js';
import { validate, userSchema, clientSchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate);

// Reports
router.get('/permits', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, reportCtrl.permitReport);
router.get('/expired', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, reportCtrl.expiredReport);
router.get('/expiring', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, reportCtrl.expiringReport);
router.get('/districts', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), reportCtrl.districtReport);
router.get('/municipalities', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), reportCtrl.municipalityReport);
router.get('/collections', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, reportCtrl.collectionReport);
router.get('/export/:type', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), districtFilter, reportCtrl.exportReport);

// User management (Super Admin only)
router.get('/users', authorize('SUPER_ADMIN'), reportCtrl.getUsers);
router.post('/users', authorize('SUPER_ADMIN'), validate(userSchema), reportCtrl.createUser);
router.put('/users/:id', authorize('SUPER_ADMIN'), validate(userSchema.partial()), reportCtrl.updateUser);
router.delete('/users/:id', authorize('SUPER_ADMIN'), reportCtrl.deleteUser);

// Client management
router.get('/clients', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), reportCtrl.getClients);
router.post('/clients', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), validate(clientSchema), reportCtrl.createClient);
router.put('/clients/:id', authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'), validate(clientSchema.partial()), reportCtrl.updateClient);
router.delete('/clients/:id', authorize('SUPER_ADMIN'), reportCtrl.deleteClient);

export default router;
