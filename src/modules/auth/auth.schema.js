import { z } from 'zod';

const roleEnum = z.enum(['ADMIN', 'MANAGER', 'STAFF']);
const departmentEnum = z.enum(['WAREHOUSE', 'PACKAGING', 'STORE', 'OPERATIONS']);

export const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().toLowerCase().email('Valid email is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: roleEnum.optional(),
    department: departmentEnum.optional().default('STORE'),
    storeId: z.string().trim().min(1).optional().nullable(),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Valid email is required'),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const listUsersSchema = {
  query: z.object({
    role: roleEnum.optional(),
    department: departmentEnum.optional(),
    storeId: z.string().trim().min(1).optional(),
  }),
};
