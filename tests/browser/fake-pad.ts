import type { Page } from '@playwright/test';
import type { Frame, Stage } from '../../src/lib/engine/types.ts';
import { simulate, type Profile } from '../../src/lib/sim/simulate.ts';

type FakePad = {
  connected: boolean;
  index: number;
  id: string;
  mapping: string;
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
  vibrationActuator?: unknown;
};
declare global {
  interface Window {
    pad: FakePad | null;
    simFrames: Frame[] | null;
    startedAt: number;
    effects: {
      strongMagnitude: number;
      weakMagnitude: number;
      duration: number;
      leftTrigger?: number;
      rightTrigger?: number;
    }[];
    stopped: number;
  }
}

export const plug = (
  page: Page,
  mapping = 'standard',
  id = 'Test pad (Vendor: 054c Product: 0ce6)',
  motors: boolean | 'triggers' = false,
) =>
  page.evaluate(
    ([m, i, v]) => {
      window.effects = [];
      window.stopped = 0;
      window.pad = {
        connected: true,
        index: 0,
        id: i as string,
        mapping: m as string,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      };
      if (v)
        window.pad.vibrationActuator = {
          playEffect: (_: string, p: Window['effects'][number]) => {
            window.effects.push(p);
            return new Promise((r) => setTimeout(() => r('complete'), 40));
          },
          effects: v === 'triggers' ? ['dual-rumble', 'trigger-rumble'] : ['dual-rumble'],
          reset: () => {
            window.stopped++;
            return Promise.resolve('complete');
          },
        };
    },
    [mapping, id, motors] as const,
  );

export const fakePad = (page: Page) =>
  page.addInitScript(() => {
    window.pad = null;
    window.simFrames = null;
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => {
        if (window.pad && window.simFrames) {
          const f =
            window.simFrames[
              Math.min(window.simFrames.length - 1, Math.floor((performance.now() - window.startedAt) / (1000 / 60)))
            ]!;
          window.pad.axes = f.axes;
          window.pad.buttons = f.buttons;
        }
        return [window.pad];
      },
    });
  });

export const drift: Stage[] = [
  { kind: 'rest', stick: 0 },
  { kind: 'rest', stick: 1 },
];
export const everything: Stage[] = [
  ...drift,
  { kind: 'range', stick: 0 },
  { kind: 'range', stick: 1 },
  { kind: 'buttons' },
];

/** Presses a button and plays a simulated controller through the test on a fast clock. */
export async function runTest(page: Page, profile: Profile, stages: Stage[], button = 'Start the full test') {
  const frames = simulate(profile, stages);
  // Paused, so time moves only when runFor is called.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await plug(page);
  await page.clock.runFor(100);
  await again(page, profile, stages, button, frames);
}
/** The same, on a page whose clock is already paused and whose controller is connected. */
export async function again(
  page: Page,
  profile: Profile,
  stages: Stage[],
  button: string,
  frames = simulate(profile, stages),
) {
  await page.evaluate((f) => {
    window.simFrames = f;
    window.startedAt = performance.now();
  }, frames);
  await page.getByRole('button', { name: button, exact: true }).click();
  await page.clock.runFor(frames.length * (1000 / 60) + 500);
}
