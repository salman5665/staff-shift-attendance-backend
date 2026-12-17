import { AppError } from './appError.js';

export const MIN_SHIFT_MINUTES = 60;
export const MAX_SHIFT_MINUTES = 960; // 16 hours max
export const BREAK_REQUIRED_AFTER_MINUTES = 360; // 6 hours
export const MIN_LONG_SHIFT_BREAK_MINUTES = 30;
export const LATE_GRACE_MINUTES = 15;

/**
 * Computes exact whole minutes between two Date objects or ISO date strings.
 */
export function diffMinutes(start, end) {
  const startDate = start instanceof Date ? start : new Date(start);
  const endDate = end instanceof Date ? end : new Date(end);
  return Math.round((endDate.getTime() - startDate.getTime()) / 60000);
}

/**
 * Checks whether two half-open time intervals [startA, endA) and [startB, endB) overlap.
 * Adjacent shifts (e.g., 09:00-17:00 and 17:00-01:00) do not overlap.
 */
export function intervalsOverlap(startA, endA, startB, endB) {
  const aStart = (startA instanceof Date ? startA : new Date(startA)).getTime();
  const aEnd = (endA instanceof Date ? endA : new Date(endA)).getTime();
  const bStart = (startB instanceof Date ? startB : new Date(startB)).getTime();
  const bEnd = (endB instanceof Date ? endB : new Date(endB)).getTime();

  return aStart < bEnd && aEnd > bStart;
}

/**
 * Validates shift duration and break rules for both same-day and overnight shifts.
 */
export function validateShiftWindow(startTime, endTime, breakMinutes = 0) {
  const start = startTime instanceof Date ? startTime : new Date(startTime);
  const end = endTime instanceof Date ? endTime : new Date(endTime);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError('Invalid startTime or endTime timestamp', 400, 'INVALID_SHIFT_TIME');
  }

  if (end <= start) {
    throw new AppError('Shift endTime must be strictly after startTime', 400, 'INVALID_SHIFT_RANGE');
  }

  const grossMinutes = diffMinutes(start, end);

  if (grossMinutes < MIN_SHIFT_MINUTES) {
    throw new AppError(
      `Shift duration must be at least ${MIN_SHIFT_MINUTES} minutes`,
      400,
      'SHIFT_TOO_SHORT'
    );
  }

  if (grossMinutes > MAX_SHIFT_MINUTES) {
    throw new AppError(
      `Shift duration cannot exceed ${MAX_SHIFT_MINUTES} minutes (16 hours)`,
      400,
      'SHIFT_TOO_LONG'
    );
  }

  if (breakMinutes < 0 || breakMinutes >= grossMinutes) {
    throw new AppError(
      'breakMinutes must be non-negative and strictly less than total shift duration',
      400,
      'INVALID_BREAK_MINUTES'
    );
  }

  if (grossMinutes > BREAK_REQUIRED_AFTER_MINUTES && breakMinutes < MIN_LONG_SHIFT_BREAK_MINUTES) {
    throw new AppError(
      `Shifts longer than ${BREAK_REQUIRED_AFTER_MINUTES / 60} hours require at least ${MIN_LONG_SHIFT_BREAK_MINUTES} break minutes`,
      400,
      'INSUFFICIENT_BREAK'
    );
  }

  const isOvernight = start.toISOString().slice(0, 10) !== end.toISOString().slice(0, 10);

  return {
    grossMinutes,
    netMinutes: grossMinutes - breakMinutes,
    isOvernight,
  };
}

/**
 * Splits net worked minutes into regular and overtime minutes based on an overtime rule.
 */
export function calculateOvertimeSplit({
  netMinutes,
  dailyThresholdMinutes = 480,
  overtimeMultiplier = 1.5,
  weekendMultiplier = 2.0,
  checkInDate = null,
}) {
  const safeNet = Math.max(0, Math.round(netMinutes));
  const threshold = Math.max(0, Math.round(dailyThresholdMinutes));

  const regularMinutes = Math.min(safeNet, threshold);
  const overtimeMinutes = Math.max(0, safeNet - threshold);

  let isWeekend = false;
  if (checkInDate) {
    const date = checkInDate instanceof Date ? checkInDate : new Date(checkInDate);
    const day = date.getUTCDay();
    isWeekend = day === 0 || day === 6;
  }

  const appliedMultiplier = isWeekend ? weekendMultiplier : overtimeMultiplier;
  const payableOvertimeEquivalentMinutes = Math.round(overtimeMinutes * appliedMultiplier);

  return {
    netMinutes: safeNet,
    regularMinutes,
    overtimeMinutes,
    isWeekend,
    appliedMultiplier,
    payableOvertimeEquivalentMinutes,
  };
}

/**
 * Parses YYYY-MM into UTC half-open bounds [start, end).
 */
export function getMonthRange(monthStr) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthStr);
  if (!match) {
    throw new AppError('month must follow YYYY-MM format', 400, 'INVALID_MONTH');
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));

  return { start, end };
}

/**
 * Converts integer minutes into rounded 2-decimal hours.
 */
export function minutesToHours(minutes) {
  return Number((minutes / 60).toFixed(2));
}
