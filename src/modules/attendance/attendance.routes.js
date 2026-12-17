import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as attendanceController from './attendance.controller.js';
import {
  checkInSchema,
  checkOutSchema,
  exportAttendanceSchema,
  listAttendanceSchema,
} from './attendance.schema.js';

export const attendanceRouter = Router();

attendanceRouter.use(authenticate);

attendanceRouter.post('/check-in', validate(checkInSchema), attendanceController.checkIn);
attendanceRouter.post('/check-out', validate(checkOutSchema), attendanceController.checkOut);
attendanceRouter.get('/', validate(listAttendanceSchema), attendanceController.listAttendance);
attendanceRouter.get(
  '/export',
  validate(exportAttendanceSchema),
  attendanceController.exportAttendance
);
