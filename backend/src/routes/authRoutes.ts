import express from 'express';
import {
  authStatus,
  changePassword,
  createAccount,
  firebaseLogin,
  forgotPasswordConfirm,
  forgotPasswordRequest,
  forgotPasswordVerifyGoogle,
  googleAuthCallback,
  googleAuthUrl,
  login,
  logout,
  me,
  signup,
  updateProfile,
} from '../controllers/authController.ts';
import { requireAuth } from '../middleware/authMiddleware.ts';

export const authRouter = express.Router();
export const oauthCallbackRouter = express.Router();

authRouter.post('/signup', signup);
authRouter.post('/create-account', createAccount);
authRouter.post('/login', login);
authRouter.post('/firebase-login', firebaseLogin);
authRouter.post('/forgot-password/request', forgotPasswordRequest);
authRouter.post('/forgot-password/confirm', forgotPasswordConfirm);
authRouter.post('/forgot-password/verify-google', forgotPasswordVerifyGoogle);
authRouter.post('/change-password', requireAuth, changePassword);
authRouter.post('/logout', requireAuth, logout);
authRouter.get('/me', me);
authRouter.patch('/profile', requireAuth, updateProfile);
authRouter.get('/status', authStatus);
authRouter.get('/google/url', googleAuthUrl);

oauthCallbackRouter.get(['/auth/google/callback', '/auth/google/callback/'], googleAuthCallback);
