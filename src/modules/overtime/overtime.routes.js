import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as overtimeController from './overtime.controller.js';
import {
  createOvertimeRuleSchema,
  overtimeSummarySchema,
  updateOvertimeRuleSchema,
} from './overtime.schema.js';

export const overtimeRouter = Router();

overtimeRouter.use(authenticate);

overtimeRouter.get('/rules', overtimeController.listRules);
overtimeRouter.post(
  '/rules',
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(createOvertimeRuleSchema),
  overtimeController.createRule
);
overtimeRouter.patch(
  '/rules/:id',
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(updateOvertimeRuleSchema),
  overtimeController.updateRule
);
overtimeRouter.get('/summary', validate(overtimeSummarySchema), overtimeController.getSummary);
