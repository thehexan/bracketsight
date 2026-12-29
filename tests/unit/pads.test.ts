import { describe, expect, it } from 'vitest';
import { PadWatch } from '../../src/lib/engine/pads.ts';

const pad = (index: number, ...down: number[]) => ({
  index,
  connected: true,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
});

describe('which controller the page listens to', () => {
  it('starts with the one whose button is pressed, or else with the first one', () => {
    const w = new PadWatch();
    w.read([null, pad(1), pad(2, 0)]);
    expect(w.first()?.index).toBe(2);
    w.read([null, pad(1), pad(2)]);
    expect(w.first()?.index).toBe(1);
  });
  it('changes on a new press, and never because a button is stuck', () => {
    const w = new PadWatch();
    w.read([pad(0), pad(1, 3)]);
    expect(w.other(0)?.index).toBe(1);
    // Button 3 stays down. The person now uses the first controller.
    w.read([pad(0, 5), pad(1, 3)]);
    expect(w.other(1)?.index).toBe(0);
    for (let i = 0; i < 5; i++) {
      w.read([pad(0, 5), pad(1, 3)]);
      expect(w.other(0)).toBeUndefined();
      expect(w.other(1)).toBeUndefined();
    }
  });
  it('reports each press once, beside a button that is stuck', () => {
    const w = new PadWatch();
    w.read([pad(0, 2)]);
    expect(w.pressed(0)).toEqual([2]);
    w.read([pad(0, 2, 9)]);
    expect(w.pressed(0)).toEqual([9]);
    w.read([pad(0, 2)]);
    expect(w.pressed(0)).toEqual([]);
  });
  it('waits for a press after the chosen one was unplugged, and takes that one back at once', () => {
    const w = new PadWatch();
    w.read([pad(0), pad(1)]);
    w.read([null, pad(1)]);
    w.lost();
    expect(w.first()).toBeUndefined();
    expect(w.others).toBe(1);
    w.read([null, pad(1, 0)]);
    expect(w.first()?.index).toBe(1);

    const again = new PadWatch();
    again.read([null, pad(1)]);
    again.lost();
    again.read([pad(0), pad(1)]);
    expect(again.first()?.index).toBe(0);
  });
});
