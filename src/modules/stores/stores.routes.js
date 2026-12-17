import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as storesController from './stores.controller.js';
import { createStoreSchema, storeIdParamSchema, updateStoreSchema } from './stores.schema.js';

export const storesRouter = Router();

storesRouter.use(authenticate);
storesRouter.get('/', storesController.listStores);
storesRouter.get('/:id', validate(storeIdParamSchema), storesController.getStore);
storesRouter.post(
  '/',
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(createStoreSchema),
  storesController.createStore
);
storesRouter.patch(
  '/:id',
  authorizeRoles('ADMIN', 'MANAGER'),
  validate(updateStoreSchema),
  storesController.updateStore
);
