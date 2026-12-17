import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { prisma as defaultPrisma } from '../src/config/prisma.js';
import { calculateOvertimeSplit, diffMinutes } from '../src/utils/time.js';

export async function seedDatabase(prisma = defaultPrisma) {
  // Clear in FK-safe order for deterministic re-seeding
  await prisma.attendanceRecord.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.overtimeRule.deleteMany();
  await prisma.user.deleteMany();
  await prisma.store.deleteMany();

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Stores & Locations for "Zari & Loom" D2C Ethnic-Wear Brand
  const jaipurWarehouse = await prisma.store.create({
    data: {
      name: 'Jaipur Central Ethnic Warehouse',
      code: 'JPR-WH-01',
      type: 'WAREHOUSE',
      city: 'Jaipur',
      address: 'Plot 14, Sitapura Industrial Area Phase II, Jaipur',
      timezone: 'Asia/Kolkata',
    },
  });

  const suratPackaging = await prisma.store.create({
    data: {
      name: 'Surat Bridal Packaging Hub',
      code: 'SRT-PK-01',
      type: 'PACKAGING_HUB',
      city: 'Surat',
      address: 'Unit 8, Ring Road Textile Park, Surat',
      timezone: 'Asia/Kolkata',
    },
  });

  const mumbaiStore = await prisma.store.create({
    data: {
      name: 'Mumbai Kala Ghoda Flagship Store',
      code: 'BOM-ST-01',
      type: 'FLAGSHIP_STORE',
      city: 'Mumbai',
      address: '22 Rope Walk Lane, Kala Ghoda, Fort, Mumbai',
      timezone: 'Asia/Kolkata',
    },
  });

  const delhiStore = await prisma.store.create({
    data: {
      name: 'Delhi Khan Market Boutique',
      code: 'DEL-ST-02',
      type: 'FLAGSHIP_STORE',
      city: 'New Delhi',
      address: 'Shop 45B, Middle Lane, Khan Market, New Delhi',
      timezone: 'Asia/Kolkata',
    },
  });

  // 2. Users (1 Admin, 1 Manager, 6 Staff across Warehouse / Packaging / Store)
  const admin = await prisma.user.create({
    data: {
      name: 'Aarav Mehta',
      email: 'admin@zariloom.in',
      passwordHash,
      role: 'ADMIN',
      department: 'OPERATIONS',
    },
  });

  const manager = await prisma.user.create({
    data: {
      name: 'Meera Kapoor',
      email: 'manager@zariloom.in',
      passwordHash,
      role: 'MANAGER',
      department: 'OPERATIONS',
      storeId: mumbaiStore.id,
    },
  });

  const rohan = await prisma.user.create({
    data: {
      name: 'Rohan Verma',
      email: 'rohan.wh@zariloom.in',
      passwordHash,
      role: 'STAFF',
      department: 'WAREHOUSE',
      storeId: jaipurWarehouse.id,
    },
  });

  const kavita = await prisma.user.create({
    data: {
      name: 'Kavita Saini',
      email: 'kavita.wh@zariloom.in',
      passwordHash,
      role: 'STAFF',
      department: 'WAREHOUSE',
      storeId: jaipurWarehouse.id,
    },
  });

  const neha = await prisma.user.create({
    data: {
      name: 'Neha Patel',
      email: 'neha.pkg@zariloom.in',
      passwordHash,
      role: 'STAFF',
      department: 'PACKAGING',
      storeId: suratPackaging.id,
    },
  });

  const vikram = await prisma.user.create({
    data: {
      name: 'Vikram Joshi',
      email: 'vikram.pkg@zariloom.in',
      passwordHash,
      role: 'STAFF',
      department: 'PACKAGING',
      storeId: suratPackaging.id,
    },
  });

  const ananya = await prisma.user.create({
    data: {
      name: 'Ananya Nair',
      email: 'ananya.store@zariloom.in',
      passwordHash,
      role: 'STAFF',
      department: 'STORE',
      storeId: mumbaiStore.id,
    },
  });

  const kabir = await prisma.user.create({
    data: {
      name: 'Kabir Malhotra',
      email: 'kabir.store@zariloom.in',
      passwordHash,
      role: 'STAFF',
      department: 'STORE',
      storeId: delhiStore.id,
    },
  });

  // 3. Overtime Rules
  const defaultRule = await prisma.overtimeRule.create({
    data: {
      name: 'Standard Brand Overtime Policy',
      dailyThresholdMinutes: 480, // 8 hours
      weeklyThresholdMinutes: 2400, // 40 hours
      overtimeMultiplier: 1.5,
      weekendMultiplier: 2.0,
      isDefault: true,
    },
  });

  const warehouseRule = await prisma.overtimeRule.create({
    data: {
      name: 'Festive Dispatch Warehouse Policy',
      department: 'WAREHOUSE',
      dailyThresholdMinutes: 480,
      weeklyThresholdMinutes: 2400,
      overtimeMultiplier: 1.75,
      weekendMultiplier: 2.25,
      isDefault: false,
    },
  });

  const packagingRule = await prisma.overtimeRule.create({
    data: {
      name: 'Bridal Packaging Sprint Policy',
      department: 'PACKAGING',
      dailyThresholdMinutes: 450, // 7.5 hours
      weeklyThresholdMinutes: 2250,
      overtimeMultiplier: 1.5,
      weekendMultiplier: 2.0,
      isDefault: false,
    },
  });

  // 4. Sample Shifts & Attendance Logs (December 2026)
  const shiftSpecs = [
    {
      staff: rohan,
      store: jaipurWarehouse,
      rule: warehouseRule,
      start: '2026-12-07T04:00:00.000Z',
      end: '2026-12-07T12:30:00.000Z',
      breakMinutes: 30,
      checkIn: '2026-12-07T04:02:00.000Z',
      checkOut: '2026-12-07T12:32:00.000Z',
      notes: 'Regular kurta & lehenga inventory intake',
    },
    {
      staff: rohan,
      store: jaipurWarehouse,
      rule: warehouseRule,
      start: '2026-12-08T04:00:00.000Z',
      end: '2026-12-08T14:30:00.000Z',
      breakMinutes: 30,
      checkIn: '2026-12-08T04:00:00.000Z',
      checkOut: '2026-12-08T15:00:00.000Z',
      notes: 'Wedding season dispatch surge (2.5h overtime)',
    },
    {
      staff: kavita,
      store: jaipurWarehouse,
      rule: warehouseRule,
      // Overnight festive warehouse audit shift
      start: '2026-12-09T17:00:00.000Z',
      end: '2026-12-10T02:00:00.000Z',
      breakMinutes: 45,
      checkIn: '2026-12-09T17:00:00.000Z',
      checkOut: '2026-12-10T02:45:00.000Z',
      notes: 'Overnight festive stock audit + QC overtime',
    },
    {
      staff: neha,
      store: suratPackaging,
      rule: packagingRule,
      start: '2026-12-10T04:30:00.000Z',
      end: '2026-12-10T13:30:00.000Z',
      breakMinutes: 30,
      checkIn: '2026-12-10T04:30:00.000Z',
      checkOut: '2026-12-10T14:00:00.000Z',
      notes: 'Bridal saree gift-box & zari ribbon packing (1.5h OT)',
    },
    {
      staff: vikram,
      store: suratPackaging,
      rule: packagingRule,
      start: '2026-12-11T04:30:00.000Z',
      end: '2026-12-11T12:30:00.000Z',
      breakMinutes: 30,
      checkIn: '2026-12-11T04:30:00.000Z',
      checkOut: '2026-12-11T12:30:00.000Z',
      notes: 'Standard D2C dispatch kitting',
    },
    {
      staff: ananya,
      store: mumbaiStore,
      rule: defaultRule,
      start: '2026-12-12T05:30:00.000Z',
      end: '2026-12-12T15:00:00.000Z',
      breakMinutes: 45,
      checkIn: '2026-12-12T05:30:00.000Z',
      checkOut: '2026-12-12T16:15:00.000Z',
      notes: 'Weekend bridal styling appointments (2h OT)',
    },
    {
      staff: kabir,
      store: delhiStore,
      rule: defaultRule,
      start: '2026-12-14T05:30:00.000Z',
      end: '2026-12-14T14:00:00.000Z',
      breakMinutes: 30,
      checkIn: '2026-12-14T05:35:00.000Z',
      checkOut: '2026-12-14T14:05:00.000Z',
      notes: 'Regular showroom floor coverage',
    },
  ];

  for (const spec of shiftSpecs) {
    const shift = await prisma.shift.create({
      data: {
        staffId: spec.staff.id,
        storeId: spec.store.id,
        createdById: manager.id,
        startTime: new Date(spec.start),
        endTime: new Date(spec.end),
        breakMinutes: spec.breakMinutes,
        roleDepartment: spec.staff.department,
        notes: spec.notes,
      },
    });

    const checkIn = new Date(spec.checkIn);
    const checkOut = new Date(spec.checkOut);
    const netMinutes = diffMinutes(checkIn, checkOut) - spec.breakMinutes;
    const split = calculateOvertimeSplit({
      netMinutes,
      dailyThresholdMinutes: spec.rule.dailyThresholdMinutes,
      overtimeMultiplier: spec.rule.overtimeMultiplier,
      weekendMultiplier: spec.rule.weekendMultiplier,
      checkInDate: checkIn,
    });

    await prisma.attendanceRecord.create({
      data: {
        staffId: spec.staff.id,
        shiftId: shift.id,
        storeId: spec.store.id,
        overtimeRuleId: spec.rule.id,
        checkIn,
        checkOut,
        breakMinutes: spec.breakMinutes,
        status: 'COMPLETED',
        regularMinutes: split.regularMinutes,
        overtimeMinutes: split.overtimeMinutes,
        notes: spec.notes,
      },
    });
  }

  return {
    storesCount: 4,
    usersCount: 8,
    overtimeRulesCount: 3,
    shiftsCount: shiftSpecs.length,
    attendanceRecordsCount: shiftSpecs.length,
    demoAdminEmail: admin.email,
    demoManagerEmail: manager.email,
    demoStaffEmail: ananya.email,
  };
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  seedDatabase()
    .then((summary) => {
      console.log('Seed completed successfully:', summary);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await defaultPrisma.$disconnect();
    });
}
