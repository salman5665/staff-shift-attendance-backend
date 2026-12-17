import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { getMonthRange, minutesToHours } from '../../utils/time.js';

export const FALLBACK_OVERTIME_RULE = {
  id: null,
  name: 'System Fallback Standard',
  dailyThresholdMinutes: 480,
  weeklyThresholdMinutes: 2400,
  overtimeMultiplier: 1.5,
  weekendMultiplier: 2.0,
};

/**
 * Resolves the most specific active overtime rule for a store & department.
 * Specificity order: (store + department) > (department) > (store) > (default) > fallback.
 */
export async function resolveApplicableOvertimeRule({ storeId = null, department = null }) {
  const rules = await prisma.overtimeRule.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
  });

  const exactMatch = rules.find((r) => r.storeId === storeId && r.department === department);
  if (exactMatch) return exactMatch;

  const deptMatch = rules.find((r) => !r.storeId && r.department === department);
  if (deptMatch) return deptMatch;

  const storeMatch = rules.find((r) => r.storeId === storeId && !r.department);
  if (storeMatch) return storeMatch;

  const defaultRule = rules.find((r) => r.isDefault);
  if (defaultRule) return defaultRule;

  return FALLBACK_OVERTIME_RULE;
}

export async function listOvertimeRules() {
  return prisma.overtimeRule.findMany({
    include: {
      store: { select: { id: true, name: true, code: true } },
    },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
}

export async function createOvertimeRule(input) {
  if (input.storeId) {
    const store = await prisma.store.findUnique({ where: { id: input.storeId } });
    if (!store) {
      throw new AppError('Store not found', 404, 'STORE_NOT_FOUND');
    }
  }

  return prisma.overtimeRule.create({
    data: {
      name: input.name,
      department: input.department ?? null,
      storeId: input.storeId ?? null,
      dailyThresholdMinutes: input.dailyThresholdMinutes,
      weeklyThresholdMinutes: input.weeklyThresholdMinutes,
      overtimeMultiplier: input.overtimeMultiplier,
      weekendMultiplier: input.weekendMultiplier,
      isDefault: input.isDefault ?? false,
    },
  });
}

export async function updateOvertimeRule(id, input) {
  const existing = await prisma.overtimeRule.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Overtime rule not found', 404, 'OVERTIME_RULE_NOT_FOUND');
  }

  return prisma.overtimeRule.update({
    where: { id },
    data: input,
  });
}

export async function getOvertimeSummary(filters, requester) {
  const effectiveStaffId = requester.role === 'STAFF' ? requester.id : filters.staffId;

  let rangeFilter = {};
  if (filters.month) {
    const { start, end } = getMonthRange(filters.month);
    rangeFilter = { gte: start, lt: end };
  } else {
    if (filters.from) rangeFilter.gte = filters.from;
    if (filters.to) rangeFilter.lte = filters.to;
  }

  const records = await prisma.attendanceRecord.findMany({
    where: {
      checkOut: { not: null },
      ...(effectiveStaffId ? { staffId: effectiveStaffId } : {}),
      ...(filters.storeId ? { storeId: filters.storeId } : {}),
      ...(Object.keys(rangeFilter).length > 0 ? { checkIn: rangeFilter } : {}),
    },
    include: {
      staff: { select: { id: true, name: true, email: true, department: true } },
      store: { select: { id: true, name: true, code: true } },
      overtimeRule: true,
    },
    orderBy: { checkIn: 'asc' },
  });

  const byStaff = new Map();

  for (const rec of records) {
    if (!byStaff.has(rec.staffId)) {
      byStaff.set(rec.staffId, {
        staff: rec.staff,
        totalShiftsLogged: 0,
        totalRegularMinutes: 0,
        totalOvertimeMinutes: 0,
        totalWorkedMinutes: 0,
        weightedOvertimeEquivalentMinutes: 0,
      });
    }

    const bucket = byStaff.get(rec.staffId);
    const rule = rec.overtimeRule || FALLBACK_OVERTIME_RULE;
    const day = rec.checkIn.getUTCDay();
    const multiplier = day === 0 || day === 6 ? rule.weekendMultiplier : rule.overtimeMultiplier;

    bucket.totalShiftsLogged += 1;
    bucket.totalRegularMinutes += rec.regularMinutes;
    bucket.totalOvertimeMinutes += rec.overtimeMinutes;
    bucket.totalWorkedMinutes += rec.regularMinutes + rec.overtimeMinutes;
    bucket.weightedOvertimeEquivalentMinutes += Math.round(rec.overtimeMinutes * multiplier);
  }

  const staffSummaries = Array.from(byStaff.values()).map((item) => ({
    staff: item.staff,
    totalShiftsLogged: item.totalShiftsLogged,
    totalRegularMinutes: item.totalRegularMinutes,
    totalOvertimeMinutes: item.totalOvertimeMinutes,
    totalWorkedMinutes: item.totalWorkedMinutes,
    totalRegularHours: minutesToHours(item.totalRegularMinutes),
    totalOvertimeHours: minutesToHours(item.totalOvertimeMinutes),
    totalWorkedHours: minutesToHours(item.totalWorkedMinutes),
    weightedOvertimeEquivalentHours: minutesToHours(item.weightedOvertimeEquivalentMinutes),
  }));

  return {
    period: filters.month || (filters.from || filters.to ? 'custom' : 'all-time'),
    staffSummaries,
  };
}
