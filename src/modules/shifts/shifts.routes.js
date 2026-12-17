import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as shiftsController from './shifts.controller.js';
import {
  createShiftSchema,
  listShiftsSchema,
  shiftIdParamSchema,
  updateShiftSchema,
} from './shifts.schema.js';

export const shiftsRouter = Router();

shiftsRouter.use(authenticate);

shiftsRouter.get('/', validate(listShiftsSchema), shiftsController.listShifts);
shiftsRouter.get('/:id', validate(shiftIdParamSchema), shiftsController.getShift);

shiftsRouter.post(
  '/',
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(createShiftSchema),
  shiftsController.createShift
);
shiftsRouter.patch(
  '/:id',
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(updateShiftSchema),
  shiftsController.updateShift
);
shiftsRouter.delete(
  '/:id',
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(shiftIdParamSchema),
  shiftsController.deleteShift
);
