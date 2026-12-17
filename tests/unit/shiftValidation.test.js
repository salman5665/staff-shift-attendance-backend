import { describe, expect, it } from 'vitest';
import { validateShiftWindow } from '../../src/utils/time.js';

describe('validateShiftWindow', () => {
  it('validates a standard same-day 8.5h shift with 30m break', () => {
    const result = validateShiftWindow(
      '2026-12-18T09:00:00.000Z',
      '2026-12-18T17:30:00.000Z',
      30
    );
    expect(result).toEqual({
      grossMinutes: 510,
      netMinutes: 480,
      isOvernight: false,
    });
  });

  it('marks overnight shifts accurately', () => {
    const result = validateShiftWindow(
      '2026-12-18T22:00:00.000Z',
      '2026-12-19T06:30:00.000Z',
      30
    );
    expect(result.isOvernight).toBe(true);
    expect(result.grossMinutes).toBe(510);
    expect(result.netMinutes).toBe(480);
  });

  it('rejects shifts where endTime is before or equal to startTime', () => {
    expect(() =>
      validateShiftWindow('2026-12-18T17:00:00.000Z', '2026-12-18T09:00:00.000Z', 0)
    ).toThrow(/strictly after startTime/i);
  });

  it('rejects shifts shorter than 60 minutes or longer than 16 hours', () => {
    expect(() =>
      validateShiftWindow('2026-12-18T09:00:00.000Z', '2026-12-18T09:45:00.000Z', 0)
    ).toThrow(/at least 60 minutes/i);

    expect(() =>
      validateShiftWindow('2026-12-18T06:00:00.000Z', '2026-12-18T23:00:00.000Z', 60)
    ).toThrow(/cannot exceed 960 minutes/i);
  });

  it('enforces a minimum 30-minute break for shifts longer than 6 hours', () => {
    expect(() =>
      validateShiftWindow('2026-12-18T09:00:00.000Z', '2026-12-18T17:00:00.000Z', 15)
    ).toThrow(/require at least 30 break minutes/i);
  });

  it('rejects breakMinutes equal to or exceeding total shift duration', () => {
    expect(() =>
      validateShiftWindow('2026-12-18T09:00:00.000Z', '2026-12-18T11:00:00.000Z', 120)
    ).toThrow(/strictly less than total shift duration/i);
  });
});
