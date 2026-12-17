import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as authController from './auth.controller.js';
import { listUsersSchema, loginSchema, registerSchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', validate(registerSchema), authController.register);
authRouter.post('/login', validate(loginSchema), authController.login);
authRouter.get('/me', authenticate, authController.me);

export const usersRouter = Router();
usersRouter.get(
  '/',
  authenticate,
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(listUsersSchema),
  authController.listUsers
);
