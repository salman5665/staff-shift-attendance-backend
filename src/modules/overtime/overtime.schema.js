import { z } from 'zod';

const departmentEnum = z.enum(['WAREHOUSE', 'PACKAGING', 'STORE', 'OPERATIONS']);

export const createOvertimeRuleSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(120),
    department: departmentEnum.optional().nullable(),
    storeId: z.string().trim().min(1).optional().nullable(),
    dailyThresholdMinutes: z.coerce.number().int().min(60).max(960).default(480),
    weeklyThresholdMinutes: z.coerce.number().int().min(300).max(5040).default(2400),
    overtimeMultiplier: z.coerce.number().min(1).max(4).default(1.5),
    weekendMultiplier: z.coerce.number().min(1).max(5).default(2.0),
    isDefault: z.boolean().optional().default(false),
  }),
};

export const updateOvertimeRuleSchema = {
  params: z.object({ id: z.string().trim().min(1) }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      dailyThresholdMinutes: z.coerce.number().int().min(60).max(960).optional(),
      weeklyThresholdMinutes: z.coerce.number().int().min(300).max(5040).optional(),
      overtimeMultiplier: z.coerce.number().min(1).max(4).optional(),
      weekendMultiplier: z.coerce.number().min(1).max(5).optional(),
      isDefault: z.boolean().optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const overtimeSummarySchema = {
  query: z.object({
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be in YYYY-MM format')
      .optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    staffId: z.string().trim().min(1).optional(),
    storeId: z.string().trim().min(1).optional(),
  }),
};
