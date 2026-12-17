import { describe, expect, it } from 'vitest';
import { calculateOvertimeSplit } from '../../src/utils/time.js';

describe('calculateOvertimeSplit', () => {
  it('assigns zero overtime when net minutes are within the daily threshold', () => {
    const result = calculateOvertimeSplit({
      netMinutes: 465,
      dailyThresholdMinutes: 480,
      overtimeMultiplier: 1.5,
      weekendMultiplier: 2.0,
      checkInDate: new Date('2026-12-17T09:00:00.000Z'), // Thursday
    });

    expect(result.regularMinutes).toBe(465);
    expect(result.overtimeMinutes).toBe(0);
    expect(result.isWeekend).toBe(false);
    expect(result.payableOvertimeEquivalentMinutes).toBe(0);
  });

  it('splits regular and overtime minutes on a weekday shift', () => {
    const result = calculateOvertimeSplit({
      netMinutes: 600, // 10 hours
      dailyThresholdMinutes: 480, // 8 hours
      overtimeMultiplier: 1.75,
      weekendMultiplier: 2.25,
      checkInDate: new Date('2026-12-17T09:00:00.000Z'), // Thursday
    });

    expect(result.regularMinutes).toBe(480);
    expect(result.overtimeMinutes).toBe(120);
    expect(result.isWeekend).toBe(false);
    expect(result.appliedMultiplier).toBe(1.75);
    expect(result.payableOvertimeEquivalentMinutes).toBe(210);
  });

  it('applies weekend multiplier on Saturday/Sunday check-ins', () => {
    const result = calculateOvertimeSplit({
      netMinutes: 540, // 9 hours
      dailyThresholdMinutes: 480,
      overtimeMultiplier: 1.5,
      weekendMultiplier: 2.0,
      checkInDate: new Date('2026-12-19T09:00:00.000Z'), // Saturday
    });

    expect(result.regularMinutes).toBe(480);
    expect(result.overtimeMinutes).toBe(60);
    expect(result.isWeekend).toBe(true);
    expect(result.appliedMultiplier).toBe(2.0);
    expect(result.payableOvertimeEquivalentMinutes).toBe(120);
  });
});
