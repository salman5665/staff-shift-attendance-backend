import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { attendanceRouter } from './modules/attendance/attendance.routes.js';
import { authRouter, usersRouter } from './modules/auth/auth.routes.js';
import { overtimeRouter } from './modules/overtime/overtime.routes.js';
import { shiftsRouter } from './modules/shifts/shifts.routes.js';
import { storesRouter } from './modules/stores/stores.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: '1mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'staff-shift-attendance-backend',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/stores', storesRouter);
  app.use('/api/shifts', shiftsRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/overtime', overtimeRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
