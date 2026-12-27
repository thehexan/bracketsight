import { thresholds as limit } from './thresholds.ts';
import type { Button } from './types.ts';

export type ButtonResult = { index: number; pressed: boolean; released: boolean; doublePresses: number };
export type TriggerResult = { index: number; rest: number; highest: number; returns: boolean | null };
type Track = ButtonResult & { down: boolean; upAt: number | null; first: number; highest: number; latest: number };

/** In the standard layout, 6 and 7 are the triggers. 16 is the system button, which the computer may intercept. */
export const TRIGGERS = [6, 7];
const REQUIRED_BUTTONS = 16;

export class ButtonCapture {
  private tracks: Track[] = [];

  feed(buttons: Button[], t: number) {
    buttons.forEach((b, index) => {
      const k = (this.tracks[index] ??= {
        index,
        pressed: false,
        released: false,
        doublePresses: 0,
        down: false,
        upAt: null,
        first: b.value,
        highest: b.value,
        latest: b.value,
      });
      k.latest = b.value;
      k.highest = Math.max(k.highest, b.value);
      if (b.pressed && !k.down) {
        if (k.upAt !== null && t - k.upAt < limit.doublePressMs) k.doublePresses++;
        k.pressed = true;
      } else if (!b.pressed && k.down) {
        k.released = true;
        k.upAt = t;
      }
      k.down = b.pressed;
    });
  }
  get buttons(): ButtonResult[] {
    return this.tracks.map(({ index, pressed, released, doublePresses }) => ({
      index,
      pressed,
      released,
      doublePresses,
    }));
  }
  get triggers(): TriggerResult[] {
    return this.tracks
      .filter((k) => TRIGGERS.includes(k.index))
      .map((k) => ({
        index: k.index,
        rest: k.first,
        highest: k.highest,
        returns: k.pressed ? k.latest <= k.first + limit.triggerReturn : null,
      }));
  }
  /** Buttons still to press and let go. */
  get waiting(): number[] {
    return this.tracks.filter((k) => k.index < REQUIRED_BUTTONS && !(k.pressed && k.released)).map((k) => k.index);
  }
  get done() {
    return this.tracks.length > 0 && this.waiting.length === 0;
  }
}
