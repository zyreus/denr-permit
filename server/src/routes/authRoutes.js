import { Router } from 'express';
import * as authCtrl from '../controllers/authController.js';
import { authenticate } from '../middlewares/auth.js';
import { validate, loginSchema, forgotPasswordSchema, resetPasswordSchema } from '../utils/validators.js';

const router = Router();

router.post('/login', validate(loginSchema), authCtrl.login);
router.post('/refresh', authCtrl.refreshToken);
router.post('/forgot-password', validate(forgotPasswordSchema), authCtrl.forgotPassword);
router.post('/reset-password', validate(resetPasswordSchema), authCtrl.resetPassword);
router.use(authenticate);
router.post('/module', authCtrl.selectPermitModule);
router.post('/logout-module', authCtrl.logoutModule);
router.post('/logout', authCtrl.logout);
router.get('/profile', authCtrl.getProfile);
router.put('/profile', authCtrl.updateProfile);
router.put('/change-password', authCtrl.changePassword);

export default router;
