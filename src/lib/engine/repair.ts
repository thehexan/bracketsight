import type { Verdict } from './verdict.ts';

/** What the visitor knows. Nothing here is guessed: "not sure" is always allowed. */
export type Problem = Extract<Verdict, 'healthy' | 'offset' | 'unstable' | 'short' | 'unclear'> | 'unknown';
export type Family = 'dualsense' | 'edge' | 'dualshock4' | 'xbox' | 'joycon' | 'other';
export type Case = {
  problem: Problem;
  family: Family;
  warranty: 'yes' | 'no' | 'unsure';
  /** What has already been done to this stick. */
  done: 'nothing' | 'cleaned' | 'replaced';
  skill: 'none' | 'solder';
  /** Whether the symptom shows in one game or in several. */
  games: 'several' | 'one' | 'unsure';
};
export type Action =
  'test' | 'leave' | 'settings' | 'warranty' | 'clean' | 'module' | 'solder' | 'shop' | 'calibrate' | 'recheck';
export type Route = { action: Action; then: Action | null };

/**
 * One recommended action and the one after it. The order is deliberate: test
 * first, use a warranty before opening anything, try what costs nothing, and
 * replace a part last. Calibration is only ever offered for a stick that is
 * steady, because it cannot repair one that is not.
 */
export function route(c: Case): Route {
  if (c.problem === 'unknown') return { action: 'test', then: null };
  if (c.problem === 'healthy') return { action: 'leave', then: null };
  if (c.problem === 'unclear') return { action: 'recheck', then: null };

  // A game's settings cost nothing to change, so they come before anything that touches the controller.
  if (c.games === 'one') return { action: 'settings', then: c.done === 'nothing' ? 'clean' : null };

  // A new part that rests off center or falls short is the case calibration exists for.
  if (c.done === 'replaced') {
    if (c.problem === 'unstable') return { action: 'recheck', then: 'shop' };
    return { action: 'calibrate', then: 'recheck' };
  }
  const replace: Action =
    c.family === 'edge' ? 'module' : c.skill === 'solder' && c.family !== 'joycon' ? 'solder' : 'shop';
  if (c.warranty === 'yes') return { action: 'warranty', then: null };
  if (c.done === 'cleaned') return { action: replace, then: replace === 'shop' ? null : 'calibrate' };
  return { action: 'clean', then: c.warranty === 'unsure' ? 'warranty' : replace };
}

/** The questions whose answers can change the next step. The others are not asked. */
export function relevant(c: Case): Record<'games' | 'warranty' | 'done' | 'skill', boolean> {
  const fault = c.problem === 'offset' || c.problem === 'unstable' || c.problem === 'short';
  const controller = fault && c.games !== 'one';
  const repair = controller && c.done !== 'replaced';
  return {
    games: fault,
    done: controller,
    warranty: repair,
    skill: repair && c.done === 'cleaned' && c.warranty !== 'yes' && c.family !== 'edge' && c.family !== 'joycon',
  };
}

export type Costs = { clean: number | null; part: number | null; shop: number | null; replacement: number | null };
export type CostRow = { key: keyof Costs; cost: number; ofNew: number | null };
/** Sorts only what the visitor typed. The site has no prices of its own. */
export function compareCosts(c: Costs): CostRow[] {
  const ok = (v: number | null): v is number => v !== null && Number.isFinite(v) && v >= 0;
  const full = ok(c.replacement) && c.replacement > 0 ? c.replacement : null;
  return (Object.keys(c) as (keyof Costs)[])
    .flatMap((key) => {
      const cost = c[key];
      return ok(cost) ? [{ key, cost, ofNew: full && key !== 'replacement' ? cost / full : null }] : [];
    })
    .sort((a, b) => a.cost - b.cost);
}
