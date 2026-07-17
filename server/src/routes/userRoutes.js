import { Router } from 'express';
import * as userCtrl from '../controllers/userController.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, userSchema } from '../utils/validators.js';

const router = Router();

router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'DISTRICT_ADMIN'));

router.get('/', userCtrl.listUsers);
router.post('/', authorize('SUPER_ADMIN'), validate(userSchema), userCtrl.createAdminUser);
router.get('/:id', userCtrl.getUser);
router.patch('/:id', validate(userSchema.partial()), userCtrl.updateUser);
router.patch('/:id/role', authorize('SUPER_ADMIN'), userCtrl.changeRole);
router.patch('/:id/reset-password', userCtrl.resetPassword);
router.delete('/:id', authorize('SUPER_ADMIN'), userCtrl.deleteUser);

export default router;
