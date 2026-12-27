import { describe, expect, it } from 'vitest';
import { C, R, SECTORS, distance, format, handPath, ticks, toDial, tracePath } from '../../src/lib/dial';
import { good, worn } from '../../src/data/example';
import { thresholds } from '../../src/lib/engine/thresholds';

describe('dial geometry', () => {
  it('puts a centerd stick at the center and full right at the edge', () => {
    expect(toDial({ x: 0, y: 0 })).toEqual({ x: C, y: C });
    expect(toDial({ x: 1, y: 0 })).toEqual({ x: C + R, y: C });
  });
  it('draws stick up as up on screen', () => expect(toDial({ x: 0, y: -1 }).y).toBeLessThan(C));
  it('keeps a square-cornered stick inside the dial', () => {
    const p = toDial({ x: 1, y: 1 });
    expect(Math.hypot(p.x - C, p.y - C)).toBeCloseTo(1.1 * R);
  });
  it('has one tick per sector and eight long ones', () => {
    expect(ticks()).toHaveLength(SECTORS);
    expect(ticks().filter((t) => t.major)).toHaveLength(8);
  });
  it('hides the hand at rest', () => {
    expect(handPath({ x: 0, y: 0 })).toBe('');
    expect(handPath({ x: 0.5, y: 0.5 })).not.toContain('NaN');
  });
  it('starts a trace once', () =>
    expect(
      tracePath([
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ]).match(/M/g),
    ).toHaveLength(1));
});
describe('format', () => {
  it('uses two decimals, a true minus sign, and no negative zero', () => {
    expect(format(0.5)).toBe('0.50');
    expect(format(-0.5)).toBe('\u22120.50');
    expect(format(-0.001)).toBe('0.00');
  });
});
describe('simulated example', () => {
  it('sits on the correct side of the offset threshold', () => {
    expect(distance(worn)).toBeGreaterThanOrEqual(thresholds.offset);
    expect(distance(good)).toBeLessThan(thresholds.offset);
  });
});
