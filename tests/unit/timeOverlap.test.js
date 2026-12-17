import { describe, expect, it } from 'vitest';
import { intervalsOverlap } from '../../src/utils/time.js';

describe('intervalsOverlap', () => {
  it('detects overlapping same-day shifts', () => {
    expect(
      intervalsOverlap(
        '2026-12-18T09:00:00.000Z',
        '2026-12-18T17:00:00.000Z',
        '2026-12-18T15:00:00.000Z',
        '2026-12-18T21:00:00.000Z'
      )
    ).toBe(true);
  });

  it('allows back-to-back adjacent shifts that share an exact boundary', () => {
    expect(
      intervalsOverlap(
        '2026-12-18T09:00:00.000Z',
        '2026-12-18T17:00:00.000Z',
        '2026-12-18T17:00:00.000Z',
        '2026-12-19T01:00:00.000Z'
      )
    ).toBe(false);
  });

  it('detects overlap between an overnight shift and a next-morning shift', () => {
    expect(
      intervalsOverlap(
        '2026-12-18T22:00:00.000Z',
        '2026-12-19T06:00:00.000Z',
        '2026-12-19T05:00:00.000Z',
        '2026-12-19T13:00:00.000Z'
      )
    ).toBe(true);
  });

  it('detects overlap between a same-day evening shift and an overnight shift', () => {
    expect(
      intervalsOverlap(
        '2026-12-18T18:00:00.000Z',
        '2026-12-18T23:00:00.000Z',
        '2026-12-18T22:00:00.000Z',
        '2026-12-19T06:00:00.000Z'
      )
    ).toBe(true);
  });

  it('allows an overnight shift followed later the next day by an afternoon shift', () => {
    expect(
      intervalsOverlap(
        '2026-12-18T22:00:00.000Z',
        '2026-12-19T06:00:00.000Z',
        '2026-12-19T14:00:00.000Z',
        '2026-12-19T22:00:00.000Z'
      )
    ).toBe(false);
  });
});
