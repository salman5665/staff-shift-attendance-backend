import { z } from 'zod';

const storeTypeEnum = z.enum(['WAREHOUSE', 'PACKAGING_HUB', 'FLAGSHIP_STORE', 'POPUP_STORE']);

export const createStoreSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().toUpperCase().min(2).max(30),
    type: storeTypeEnum.default('FLAGSHIP_STORE'),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(4).max(250),
    timezone: z.string().trim().min(2).max(60).default('Asia/Kolkata'),
  }),
};

export const updateStoreSchema = {
  params: z.object({ id: z.string().trim().min(1) }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      type: storeTypeEnum.optional(),
      city: z.string().trim().min(2).max(80).optional(),
      address: z.string().trim().min(4).max(250).optional(),
      timezone: z.string().trim().min(2).max(60).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const storeIdParamSchema = {
  params: z.object({ id: z.string().trim().min(1) }),
};
