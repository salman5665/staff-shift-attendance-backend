import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { toCsv } from '../../utils/csv.js';
import {
  LATE_GRACE_MINUTES,
  calculateOvertimeSplit,
  diffMinutes,
  getMonthRange,
  minutesToHours,
} from '../../utils/time.js';
import { resolveApplicableOvertimeRule } from '../overtime/overtime.service.js';

const attendanceInclude = {
  staff: {
    select: { id: true, name: true, email: true, role: true, department: true },
  },
  store: {
    select: { id: true, name: true, code: true, type: true, city: true },
  },
  shift: {
    select: { id: true, startTime: true, endTime: true, breakMinutes: true, roleDepartment: true },
  },
  overtimeRule: {
    select: {
      id: true,
      name: true,
      dailyThresholdMinutes: true,
      overtimeMultiplier: true,
      weekendMultiplier: true,
    },
  },
};

function enrichRecord(record) {
  const workedMinutes = record.regularMinutes + record.overtimeMinutes;
  return {
    ...record,
    regularHours: minutesToHours(record.regularMinutes),
    overtimeHours: minutesToHours(record.overtimeMinutes),
    workedHours: minutesToHours(workedMinutes),
  };
}

export async function checkIn(input, requester) {
  const isPrivileged = requester.role === 'ADMIN' || requester.role === 'MANAGER';
  if (input.staffId && input.staffId !== requester.id && !isPrivileged) {
    throw new AppError('Staff members can only check in for themselves', 403, 'FORBIDDEN');
  }

  if (input.checkInTime && !isPrivileged) {
    throw new AppError(
      'Only ADMIN or MANAGER can specify a manual checkInTime',
      403,
      'FORBIDDEN'
    );
  }

  const targetStaffId = input.staffId || requester.id;
  const checkInTime = input.checkInTime || new Date();

  const staff = await prisma.user.findUnique({ where: { id: targetStaffId } });
  if (!staff || !staff.isActive) {
    throw new AppError('Staff member not found or inactive', 404, 'STAFF_NOT_FOUND');
  }

  const openRecord = await prisma.attendanceRecord.findFirst({
    where: { staffId: targetStaffId, checkOut: null },
  });
  if (openRecord) {
    throw new AppError(
      'Staff member already has an active check-in without a check-out',
      409,
      'ALREADY_CHECKED_IN',
      { openRecordId: openRecord.id }
    );
  }

  let linkedShift = null;
  if (input.shiftId) {
    linkedShift = await prisma.shift.findUnique({ where: { id: input.shiftId } });
    if (!linkedShift || linkedShift.status === 'CANCELLED') {
      throw new AppError('Scheduled shift not found or cancelled', 404, 'SHIFT_NOT_FOUND');
    }
    if (linkedShift.staffId !== targetStaffId) {
      throw new AppError('Shift does not belong to this staff member', 400, 'SHIFT_STAFF_MISMATCH');
    }
  } else {
    // Auto-match a scheduled shift whose startTime is within +/- 2 hours of check-in.
    const twoHoursMs = 2 * 60 * 60 * 1000;
    linkedShift = await prisma.shift.findFirst({
      where: {
        staffId: targetStaffId,
        status: 'SCHEDULED',
        startTime: {
          gte: new Date(checkInTime.getTime() - twoHoursMs),
          lte: new Date(checkInTime.getTime() + twoHoursMs),
        },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  const storeId = input.storeId || linkedShift?.storeId || staff.storeId;
  if (!storeId) {
    throw new AppError(
      'storeId is required when staff has no default store or linked shift',
      400,
      'STORE_REQUIRED'
    );
  }

  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (!store || !store.isActive) {
    throw new AppError('Store/location not found or inactive', 404, 'STORE_NOT_FOUND');
  }

  let status = 'CHECKED_IN';
  if (linkedShift) {
    const minutesLate = diffMinutes(linkedShift.startTime, checkInTime);
    if (minutesLate > LATE_GRACE_MINUTES) {
      status = 'LATE';
    }
  }

  const record = await prisma.attendanceRecord.create({
    data: {
      staffId: targetStaffId,
      shiftId: linkedShift?.id ?? null,
      storeId,
      checkIn: checkInTime,
      breakMinutes: input.breakMinutes ?? linkedShift?.breakMinutes ?? 0,
      status,
      notes: input.notes ?? null,
    },
    include: attendanceInclude,
  });

  return enrichRecord(record);
}

export async function checkOut(input, requester) {
  const isPrivileged = requester.role === 'ADMIN' || requester.role === 'MANAGER';

  if (input.staffId && input.staffId !== requester.id && !isPrivileged) {
    throw new AppError('Staff members can only check out for themselves', 403, 'FORBIDDEN');
  }

  if (input.checkOutTime && !isPrivileged) {
    throw new AppError(
      'Only ADMIN or MANAGER can specify a manual checkOutTime',
      403,
      'FORBIDDEN'
    );
  }

  let openRecord = null;
  if (input.recordId) {
    openRecord = await prisma.attendanceRecord.findUnique({
      where: { id: input.recordId },
      include: { staff: true },
    });
    if (!openRecord) {
      throw new AppError('Attendance record not found', 404, 'RECORD_NOT_FOUND');
    }
    if (!isPrivileged && openRecord.staffId !== requester.id) {
      throw new AppError('You cannot check out another staff member', 403, 'FORBIDDEN');
    }
    if (openRecord.checkOut) {
      throw new AppError('This attendance record is already checked out', 409, 'ALREADY_CHECKED_OUT');
    }
  } else {
    const targetStaffId = input.staffId || requester.id;
    openRecord = await prisma.attendanceRecord.findFirst({
      where: { staffId: targetStaffId, checkOut: null },
      orderBy: { checkIn: 'desc' },
      include: { staff: true },
    });
    if (!openRecord) {
      throw new AppError('No active check-in found to check out', 404, 'NO_ACTIVE_CHECKIN');
    }
  }

  const checkOutTime = input.checkOutTime || new Date();
  if (checkOutTime <= openRecord.checkIn) {
    throw new AppError(
      'checkOutTime must be strictly after checkIn time',
      400,
      'INVALID_CHECKOUT_TIME'
    );
  }

  const grossMinutes = diffMinutes(openRecord.checkIn, checkOutTime);
  const breakMinutes = input.breakMinutes ?? openRecord.breakMinutes ?? 0;

  if (breakMinutes >= grossMinutes) {
    throw new AppError(
      'breakMinutes must be strictly less than total elapsed time between check-in and check-out',
      400,
      'INVALID_BREAK_MINUTES'
    );
  }

  const netMinutes = grossMinutes - breakMinutes;
  const rule = await resolveApplicableOvertimeRule({
    storeId: openRecord.storeId,
    department: openRecord.staff.department,
  });

  const split = calculateOvertimeSplit({
    netMinutes,
    dailyThresholdMinutes: rule.dailyThresholdMinutes,
    overtimeMultiplier: rule.overtimeMultiplier,
    weekendMultiplier: rule.weekendMultiplier,
    checkInDate: openRecord.checkIn,
  });

  const updated = await prisma.attendanceRecord.update({
    where: { id: openRecord.id },
    data: {
      checkOut: checkOutTime,
      breakMinutes,
      regularMinutes: split.regularMinutes,
      overtimeMinutes: split.overtimeMinutes,
      overtimeRuleId: rule.id ?? null,
      status: 'COMPLETED',
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
    include: attendanceInclude,
  });

  return enrichRecord(updated);
}

export async function listAttendance(filters, requester) {
  const effectiveStaffId = requester.role === 'STAFF' ? requester.id : filters.staffId;

  let checkInFilter = {};
  if (filters.month) {
    const { start, end } = getMonthRange(filters.month);
    checkInFilter = { gte: start, lt: end };
  } else {
    if (filters.from) checkInFilter.gte = filters.from;
    if (filters.to) checkInFilter.lte = filters.to;
  }

  const records = await prisma.attendanceRecord.findMany({
    where: {
      ...(effectiveStaffId ? { staffId: effectiveStaffId } : {}),
      ...(filters.storeId ? { storeId: filters.storeId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(Object.keys(checkInFilter).length > 0 ? { checkIn: checkInFilter } : {}),
    },
    include: attendanceInclude,
    orderBy: { checkIn: 'desc' },
  });

  return records.map(enrichRecord);
}

export async function exportMonthlyCsv({ month, staffId, storeId }, requester) {
  const { start, end } = getMonthRange(month);
  const effectiveStaffId = requester.role === 'STAFF' ? requester.id : staffId;

  const records = await prisma.attendanceRecord.findMany({
    where: {
      checkIn: { gte: start, lt: end },
      ...(effectiveStaffId ? { staffId: effectiveStaffId } : {}),
      ...(storeId ? { storeId } : {}),
    },
    include: attendanceInclude,
    orderBy: { checkIn: 'asc' },
  });

  const headers = [
    { key: 'recordId', label: 'Record ID' },
    { key: 'staffName', label: 'Staff Name' },
    { key: 'staffEmail', label: 'Staff Email' },
    { key: 'department', label: 'Department' },
    { key: 'storeCode', label: 'Store Code' },
    { key: 'storeName', label: 'Store Name' },
    { key: 'shiftId', label: 'Shift ID' },
    { key: 'checkIn', label: 'Check In (UTC)' },
    { key: 'checkOut', label: 'Check Out (UTC)' },
    { key: 'breakMinutes', label: 'Break Minutes' },
    { key: 'netWorkedHours', label: 'Net Worked Hours' },
    { key: 'regularHours', label: 'Regular Hours' },
    { key: 'overtimeHours', label: 'Overtime Hours' },
    { key: 'status', label: 'Status' },
    { key: 'notes', label: 'Notes' },
  ];

  const rows = records.map((rec) => {
    const netMinutes = rec.regularMinutes + rec.overtimeMinutes;
    return {
      recordId: rec.id,
      staffName: rec.staff.name,
      staffEmail: rec.staff.email,
      department: rec.staff.department,
      storeCode: rec.store.code,
      storeName: rec.store.name,
      shiftId: rec.shiftId || '',
      checkIn: rec.checkIn.toISOString(),
      checkOut: rec.checkOut ? rec.checkOut.toISOString() : '',
      breakMinutes: rec.breakMinutes,
      netWorkedHours: minutesToHours(netMinutes).toFixed(2),
      regularHours: minutesToHours(rec.regularMinutes).toFixed(2),
      overtimeHours: minutesToHours(rec.overtimeMinutes).toFixed(2),
      status: rec.status,
      notes: rec.notes || '',
    };
  });

  const csv = toCsv(headers, rows);
  return {
    filename: `attendance-${month}.csv`,
    csv,
    count: rows.length,
  };
}
