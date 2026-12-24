import { Router } from 'express';
import * as authCtrl from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import {
  loginSchema,
  registerFranchiseSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from '../validators/schemas.js';

const router = Router();

router.post('/login', authLimiter, validate(loginSchema), authCtrl.login);
router.post('/register-franchise', authLimiter, validate(registerFranchiseSchema), authCtrl.registerFranchise);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), authCtrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), authCtrl.resetPassword);
router.get('/me', authenticate, authCtrl.getMe);
router.post('/logout', authenticate, authCtrl.logout);
router.post('/change-password', authenticate, validate(changePasswordSchema), authCtrl.changePassword);

export default router;
