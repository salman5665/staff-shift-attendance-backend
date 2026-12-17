import { z } from 'zod';

const departmentEnum = z.enum(['WAREHOUSE', 'PACKAGING', 'STORE', 'OPERATIONS']);
const shiftStatusEnum = z.enum(['SCHEDULED', 'CANCELLED']);

export const createShiftSchema = {
  body: z.object({
    staffId: z.string().trim().min(1, 'staffId is required'),
    storeId: z.string().trim().min(1, 'storeId is required'),
    startTime: z.coerce.date({ invalid_type_error: 'startTime must be a valid ISO datetime' }),
    endTime: z.coerce.date({ invalid_type_error: 'endTime must be a valid ISO datetime' }),
    breakMinutes: z.coerce.number().int().min(0).max(240).default(30),
    roleDepartment: departmentEnum.optional(),
    notes: z.string().trim().max(500).optional().nullable(),
  }),
};

export const updateShiftSchema = {
  params: z.object({ id: z.string().trim().min(1) }),
  body: z
    .object({
      storeId: z.string().trim().min(1).optional(),
      startTime: z.coerce.date().optional(),
      endTime: z.coerce.date().optional(),
      breakMinutes: z.coerce.number().int().min(0).max(240).optional(),
      roleDepartment: departmentEnum.optional(),
      status: shiftStatusEnum.optional(),
      notes: z.string().trim().max(500).optional().nullable(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const shiftIdParamSchema = {
  params: z.object({ id: z.string().trim().min(1) }),
};

export const listShiftsSchema = {
  query: z.object({
    staffId: z.string().trim().min(1).optional(),
    storeId: z.string().trim().min(1).optional(),
    department: departmentEnum.optional(),
    status: shiftStatusEnum.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
};
