import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const testDbPath = path.join(rootDir, 'prisma', 'test-e2e.db');

// Remove stale test DB so every E2E run starts from a clean migration + seed state
for (const suffix of ['', '-journal', '-wal', '-shm']) {
  const candidate = `${testDbPath}${suffix}`;
  if (fs.existsSync(candidate)) {
    fs.unlinkSync(candidate);
  }
}

process.env.NODE_ENV = 'test';
process.env.PORT = '4010';
process.env.DATABASE_URL = 'file:./test-e2e.db';
process.env.JWT_SECRET = 'e2e-test-jwt-secret-key-2026';

execSync('npx prisma migrate deploy', {
  cwd: rootDir,
  stdio: 'inherit',
  env: process.env,
});

const { prisma } = await import('../../src/config/prisma.js');
const { seedDatabase } = await import('../../prisma/seed.js');
const { createApp } = await import('../../src/app.js');

await seedDatabase(prisma);

const app = createApp();
const server = app.listen(4010, '127.0.0.1', () => {
  console.log('E2E test server listening on http://127.0.0.1:4010');
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
