import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const testDbPath = path.join(rootDir, 'prisma', 'test-integration.db');

for (const suffix of ['', '-journal', '-wal', '-shm']) {
  const candidate = `${testDbPath}${suffix}`;
  if (fs.existsSync(candidate)) {
    fs.unlinkSync(candidate);
  }
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'file:./test-integration.db';
process.env.JWT_SECRET = 'integration-test-secret-2026';

execSync('npx prisma migrate deploy', {
  cwd: rootDir,
  stdio: 'pipe',
  env: process.env,
});

const { prisma } = await import('../../src/config/prisma.js');
const { seedDatabase } = await import('../../prisma/seed.js');
const { createApp } = await import('../../src/app.js');

const app = createApp();

let adminToken;
let managerToken;
let staffToken;
let staffUser;
let store;

beforeAll(async () => {
  await seedDatabase(prisma);

  const [adminLogin, managerLogin, staffLogin] = await Promise.all([
    request(app).post('/api/auth/login').send({
      email: 'admin@zariloom.in',
      password: 'Password123!',
    }),
    request(app).post('/api/auth/login').send({
      email: 'manager@zariloom.in',
      password: 'Password123!',
    }),
    request(app).post('/api/auth/login').send({
      email: 'rohan.wh@zariloom.in',
      password: 'Password123!',
    }),
  ]);

  adminToken = adminLogin.body.data.token;
  managerToken = managerLogin.body.data.token;
  staffToken = staffLogin.body.data.token;
  staffUser = staffLogin.body.data.user;

  const storesRes = await request(app)
    .get('/api/stores')
    .set('Authorization', `Bearer ${managerToken}`);
  store = storesRes.body.data.stores.find((s) => s.code === 'JPR-WH-01');
});

afterAll(async () => {
  await prisma.$disconnect();
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const candidate = `${testDbPath}${suffix}`;
    if (fs.existsSync(candidate)) {
      fs.unlinkSync(candidate);
    }
  }
});

describe('Auth & RBAC API', () => {
  it('registers a new STAFF user and rejects unauthenticated role escalation', async () => {
    const escalationRes = await request(app).post('/api/auth/register').send({
      name: 'Rogue User',
      email: 'rogue@zariloom.in',
      password: 'Password123!',
      role: 'ADMIN',
    });
    expect(escalationRes.status).toBe(403);
    expect(escalationRes.body.error.code).toBe('ROLE_ESCALATION_DENIED');

    const okRes = await request(app).post('/api/auth/register').send({
      name: 'Priya Sharma',
      email: 'priya.pkg@zariloom.in',
      password: 'Password123!',
      department: 'PACKAGING',
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.user.role).toBe('STAFF');
    expect(okRes.body.data.token).toBeTruthy();
  });

  it('forbids STAFF from creating shifts or viewing all users', async () => {
    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(usersRes.status).toBe(403);

    const shiftRes = await request(app)
      .post('/api/shifts')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        staffId: staffUser.id,
        storeId: store.id,
        startTime: '2026-12-25T09:00:00.000Z',
        endTime: '2026-12-25T17:30:00.000Z',
        breakMinutes: 30,
      });
    expect(shiftRes.status).toBe(403);
  });

  it('allows ADMIN to access /api/auth/me', async () => {
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.role).toBe('ADMIN');
  });
});

describe('Shifts, Overlap & Validation API', () => {
  it('enforces break rules for shifts longer than 6 hours', async () => {
    const res = await request(app)
      .post('/api/shifts')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        staffId: staffUser.id,
        storeId: store.id,
        startTime: '2026-12-21T08:00:00.000Z',
        endTime: '2026-12-21T16:00:00.000Z',
        breakMinutes: 10,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INSUFFICIENT_BREAK');
  });

  it('creates an overnight shift and rejects overlapping same-day or overnight shifts', async () => {
    const createRes = await request(app)
      .post('/api/shifts')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        staffId: staffUser.id,
        storeId: store.id,
        startTime: '2026-12-21T22:00:00.000Z',
        endTime: '2026-12-22T06:30:00.000Z',
        breakMinutes: 30,
        notes: 'Overnight festive inventory replenishment',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.shift.isOvernight).toBe(true);
    expect(createRes.body.data.shift.netMinutes).toBe(480);

    const overlapRes = await request(app)
      .post('/api/shifts')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        staffId: staffUser.id,
        storeId: store.id,
        startTime: '2026-12-22T05:00:00.000Z',
        endTime: '2026-12-22T13:30:00.000Z',
        breakMinutes: 30,
      });

    expect(overlapRes.status).toBe(409);
    expect(overlapRes.body.error.code).toBe('SHIFT_OVERLAP');
  });
});

describe('Attendance, Overtime & CSV Export API', () => {
  it('calculates overtime on check-out and exports monthly CSV', async () => {
    const checkInRes = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        staffId: staffUser.id,
        storeId: store.id,
        checkInTime: '2026-12-23T04:00:00.000Z',
        breakMinutes: 30,
        notes: 'Bridal order dispatch surge',
      });

    expect(checkInRes.status).toBe(201);
    const recordId = checkInRes.body.data.record.id;

    const dupRes = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ storeId: store.id });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('ALREADY_CHECKED_IN');

    // 10.5 gross hours - 0.5h break = 10h net -> 8h regular (480m) + 2h overtime (120m)
    const checkOutRes = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        recordId,
        checkOutTime: '2026-12-23T14:30:00.000Z',
        breakMinutes: 30,
      });

    expect(checkOutRes.status).toBe(200);
    expect(checkOutRes.body.data.record.regularMinutes).toBe(480);
    expect(checkOutRes.body.data.record.overtimeMinutes).toBe(120);
    expect(checkOutRes.body.data.record.overtimeHours).toBe(2);

    const exportRes = await request(app)
      .get('/api/attendance/export?month=2026-12&format=csv')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toMatch(/text\/csv/);
    expect(exportRes.headers['content-disposition']).toBe(
      'attachment; filename="attendance-2026-12.csv"'
    );
    expect(exportRes.text).toContain('Record ID,Staff Name,Staff Email');
    expect(exportRes.text).toContain('Rohan Verma');
    expect(exportRes.text).toContain('2.00');

    const badExportRes = await request(app)
      .get('/api/attendance/export?month=2026-13&format=csv')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(badExportRes.status).toBe(400);
    expect(badExportRes.body.error.code).toBe('VALIDATION_ERROR');
  });
});
