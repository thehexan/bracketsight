import { describe, expect, it } from 'vitest';
import { R, SECTORS, STICKS, distance, format, ticks, toDial, tracePath, view } from '../../src/lib/view/dial.ts';
import { good, worn } from '../../src/data/example.ts';
import { thresholds } from '../../src/lib/engine/thresholds.ts';

describe('dial geometry', () => {
  it('puts a centerd stick at the center and full right at the edge', () => {
    expect(toDial({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(toDial({ x: 1, y: 0 })).toEqual({ x: R, y: 0 });
  });
  it('draws stick up as up on screen', () => expect(toDial({ x: 0, y: -1 }).y).toBeLessThan(0));
  it('keeps a square-cornered stick inside the dial', () => {
    const p = toDial({ x: 1, y: 1 });
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(1.1 * R);
  });
  it('has one tick per sector and eight long ones', () => {
    expect(ticks()).toHaveLength(SECTORS);
    expect(ticks().filter((t) => t.major)).toHaveLength(8);
  });
  it('moves in on a stick without changing the shape of the drawing', () => {
    const [, , fullWidth, fullHeight] = view(null);
    for (const layout of ['level', 'staggered'] as const)
      for (const i of [0, 1] as const) {
        const [x, y, w, h] = view(i, layout);
        expect(w / h).toBeCloseTo(fullWidth / fullHeight);
        expect([x + w / 2, y + h / 2]).toEqual([STICKS[layout][i].x, STICKS[layout][i].y]);
      }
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
