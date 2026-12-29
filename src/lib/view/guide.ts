/** The words for each moment of a test. Step, instruction and count come from one place, so they cannot disagree. */
import { directions } from '../engine/rest.ts';
import type { Session } from '../engine/session.ts';
import { TRIGGERS } from '../engine/buttons.ts';
import { capture } from '../engine/thresholds.ts';
import { stickName } from './dom.ts';

export type Guide = { step: string; title: string; detail: string; count: string };

/** `paused` means that the page was in the background, so the current part has started again. */
export function guide(session: Session, names: string[], paused: boolean): Guide {
  const a = session.active!;
  const at = `Step ${session.index + 1} of ${session.stages.length}`;
  const again = 'The page was in the background, so this part starts again. ';
  const back = paused ? again : '';
  if (a.kind === 'quick')
    return {
      step: 'Quick check',
      title: 'Take your hands off both sticks',
      detail: `${back}Put the controller down or hold it still.`,
      count: `${Math.ceil((capture.quickMs - a.run.elapsed) / 1000)} seconds left`,
    };
  if (a.kind === 'rest') {
    const n = a.run.target % capture.directions;
    const push = a.run.phase === 'push';
    const far = a.run.awayMs > 6000;
    return {
      step: `${at}: ${stickName(a.stick).toLowerCase()}, release test`,
      title: far ? 'Let go of the stick' : push ? `Push ${directions[n]}, then let go` : 'Hands off',
      detail: far
        ? 'If you have already let go, it rests too far out for this test. End the test and start the quick check, which needs no push.'
        : push
          ? `${back}Push to the orange target, then let the stick spring back by itself.`
          : 'Measuring where the stick settles. This takes one second.',
      count: `Direction ${n + 1} of ${capture.directions}`,
    };
  }
  if (a.kind === 'range') {
    const round =
      Math.min(capture.turns, Math.floor(a.run.turns) + 1) + (a.run.way === 'clockwise' ? 0 : capture.turns);
    return {
      step: `${at}: ${stickName(a.stick).toLowerCase()}, full range`,
      title: a.run.circlesDone ? 'Keep circling, a little slower' : `Circle ${a.run.way}, slowly`,
      detail: a.run.circlesDone
        ? 'Some marks around the stick are still empty.'
        : 'Keep the stick against the rim. The marks fill in as you pass them.',
      count: a.run.circlesDone ? 'Filling the gaps' : `Circle ${round} of ${capture.turns * 2}`,
    };
  }
  const total = a.run.buttons.filter((b) => b.index < 16).length;
  const seen = total - a.run.waiting.length;
  const step = `${at}: buttons and triggers`;
  const count = total ? `${seen} of ${total} seen` : 'Waiting for the first press';
  const { target } = a.run;
  if (target === null)
    return {
      step,
      title: 'Press every button once',
      detail: 'Pull both triggers all the way, then let go. Finish early if your controller has fewer buttons.',
      count,
    };
  const name = names[target] ?? `Button ${target + 1}`;
  return {
    step,
    title: TRIGGERS.includes(target) ? `Pull ${name} all the way` : `Press ${name}`,
    detail: 'Then let go. The order is different every time. If nothing happens, try again before you give up on it.',
    count,
  };
}
