import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { intervalsOverlap, validateShiftWindow } from '../../utils/time.js';

const shiftInclude = {
  staff: {
    select: { id: true, name: true, email: true, role: true, department: true },
  },
  store: {
    select: { id: true, name: true, code: true, type: true, city: true },
  },
  createdBy: {
    select: { id: true, name: true, role: true },
  },
};

function enrichShift(shift) {
  const windowMeta = validateShiftWindow(shift.startTime, shift.endTime, shift.breakMinutes);
  return {
    ...shift,
    grossMinutes: windowMeta.grossMinutes,
    netMinutes: windowMeta.netMinutes,
    isOvernight: windowMeta.isOvernight,
  };
}

/**
 * Ensures a staff member has no SCHEDULED shift overlapping [startTime, endTime).
 * Works across both same-day and overnight shifts.
 */
export async function assertNoShiftOverlap({ staffId, startTime, endTime, excludeShiftId = null }) {
  const candidateOverlaps = await prisma.shift.findMany({
    where: {
      staffId,
      status: 'SCHEDULED',
      startTime: { lt: endTime },
      endTime: { gt: startTime },
      ...(excludeShiftId ? { id: { not: excludeShiftId } } : {}),
    },
    orderBy: { startTime: 'asc' },
  });

  const conflicting = candidateOverlaps.find((existing) =>
    intervalsOverlap(startTime, endTime, existing.startTime, existing.endTime)
  );

  if (conflicting) {
    throw new AppError(
      'Staff member already has an overlapping shift scheduled in this time window',
      409,
      'SHIFT_OVERLAP',
      {
        conflictingShiftId: conflicting.id,
        conflictingStartTime: conflicting.startTime,
        conflictingEndTime: conflicting.endTime,
      }
    );
  }
}

export async function createShift(input, createdById) {
  validateShiftWindow(input.startTime, input.endTime, input.breakMinutes);

  const [staff, store] = await Promise.all([
    prisma.user.findUnique({ where: { id: input.staffId } }),
    prisma.store.findUnique({ where: { id: input.storeId } }),
  ]);

  if (!staff || !staff.isActive) {
    throw new AppError('Assigned staff member not found or inactive', 404, 'STAFF_NOT_FOUND');
  }
  if (!store || !store.isActive) {
    throw new AppError('Store/location not found or inactive', 404, 'STORE_NOT_FOUND');
  }

  await assertNoShiftOverlap({
    staffId: input.staffId,
    startTime: input.startTime,
    endTime: input.endTime,
  });

  const shift = await prisma.shift.create({
    data: {
      staffId: input.staffId,
      storeId: input.storeId,
      createdById,
      startTime: input.startTime,
      endTime: input.endTime,
      breakMinutes: input.breakMinutes,
      roleDepartment: input.roleDepartment || staff.department,
      notes: input.notes ?? null,
    },
    include: shiftInclude,
  });

  return enrichShift(shift);
}

export async function listShifts(filters, requester) {
  const effectiveStaffId = requester.role === 'STAFF' ? requester.id : filters.staffId;

  const shifts = await prisma.shift.findMany({
    where: {
      ...(effectiveStaffId ? { staffId: effectiveStaffId } : {}),
      ...(filters.storeId ? { storeId: filters.storeId } : {}),
      ...(filters.department ? { roleDepartment: filters.department } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.from ? { endTime: { gt: filters.from } } : {}),
      ...(filters.to ? { startTime: { lt: filters.to } } : {}),
    },
    include: shiftInclude,
    orderBy: { startTime: 'asc' },
  });

  return shifts.map(enrichShift);
}

export async function getShiftById(id, requester) {
  const shift = await prisma.shift.findUnique({
    where: { id },
    include: shiftInclude,
  });

  if (!shift) {
    throw new AppError('Shift not found', 404, 'SHIFT_NOT_FOUND');
  }

  if (requester.role === 'STAFF' && shift.staffId !== requester.id) {
    throw new AppError('You do not have permission to view this shift', 403, 'FORBIDDEN');
  }

  return enrichShift(shift);
}

export async function updateShift(id, input) {
  const existing = await prisma.shift.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Shift not found', 404, 'SHIFT_NOT_FOUND');
  }

  if (input.storeId) {
    const store = await prisma.store.findUnique({ where: { id: input.storeId } });
    if (!store || !store.isActive) {
      throw new AppError('Store/location not found or inactive', 404, 'STORE_NOT_FOUND');
    }
  }

  const nextStart = input.startTime ?? existing.startTime;
  const nextEnd = input.endTime ?? existing.endTime;
  const nextBreak = input.breakMinutes ?? existing.breakMinutes;
  const nextStatus = input.status ?? existing.status;

  validateShiftWindow(nextStart, nextEnd, nextBreak);

  if (nextStatus === 'SCHEDULED') {
    await assertNoShiftOverlap({
      staffId: existing.staffId,
      startTime: nextStart,
      endTime: nextEnd,
      excludeShiftId: id,
    });
  }

  const updated = await prisma.shift.update({
    where: { id },
    data: {
      ...(input.storeId !== undefined ? { storeId: input.storeId } : {}),
      ...(input.startTime !== undefined ? { startTime: input.startTime } : {}),
      ...(input.endTime !== undefined ? { endTime: input.endTime } : {}),
      ...(input.breakMinutes !== undefined ? { breakMinutes: input.breakMinutes } : {}),
      ...(input.roleDepartment !== undefined ? { roleDepartment: input.roleDepartment } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
    include: shiftInclude,
  });

  return enrichShift(updated);
}

export async function deleteShift(id) {
  const existing = await prisma.shift.findUnique({
    where: { id },
    include: { _count: { select: { attendanceRecords: true } } },
  });

  if (!existing) {
    throw new AppError('Shift not found', 404, 'SHIFT_NOT_FOUND');
  }

  if (existing._count.attendanceRecords > 0) {
    const cancelled = await prisma.shift.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: shiftInclude,
    });
    return { action: 'CANCELLED', shift: enrichShift(cancelled) };
  }

  await prisma.shift.delete({ where: { id } });
  return { action: 'DELETED', shiftId: id };
}
