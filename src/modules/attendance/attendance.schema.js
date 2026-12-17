import { z } from 'zod';

const attendanceStatusEnum = z.enum(['CHECKED_IN', 'COMPLETED', 'LATE', 'ABSENT', 'HALF_DAY']);

export const checkInSchema = {
  body: z.object({
    staffId: z.string().trim().min(1).optional(),
    shiftId: z.string().trim().min(1).optional(),
    storeId: z.string().trim().min(1).optional(),
    checkInTime: z.coerce.date().optional(),
    breakMinutes: z.coerce.number().int().min(0).max(240).optional(),
    notes: z.string().trim().max(500).optional().nullable(),
  }),
};

export const checkOutSchema = {
  body: z.object({
    recordId: z.string().trim().min(1).optional(),
    staffId: z.string().trim().min(1).optional(),
    checkOutTime: z.coerce.date().optional(),
    breakMinutes: z.coerce.number().int().min(0).max(240).optional(),
    notes: z.string().trim().max(500).optional().nullable(),
  }),
};

export const listAttendanceSchema = {
  query: z.object({
    staffId: z.string().trim().min(1).optional(),
    storeId: z.string().trim().min(1).optional(),
    status: attendanceStatusEnum.optional(),
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be in YYYY-MM format')
      .optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
};

export const exportAttendanceSchema = {
  query: z.object({
    month: z
      .string({ required_error: 'month query parameter is required (YYYY-MM)' })
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be in YYYY-MM format'),
    format: z.enum(['csv']).default('csv'),
    staffId: z.string().trim().min(1).optional(),
    storeId: z.string().trim().min(1).optional(),
  }),
};
