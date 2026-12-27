import type { SessionResult, StickResult } from './session.ts';

/** One word for a stick, used by the repair finder, the history and the comparison. */
const verdicts = ['healthy', 'offset', 'unstable', 'short', 'unclear', 'incomplete'] as const;
export type Verdict = (typeof verdicts)[number];

/** Wear outranks everything, because it changes what must not be done next. */
export function stickVerdict(s: StickResult): Verdict {
  const rest = s.rest?.verdict,
    range = s.range?.verdict;
  if (rest === 'unstable') return 'unstable';
  if (rest === 'offset') return 'offset';
  if (range === 'short') return 'short';
  if (rest === 'unclear') return 'unclear';
  if (rest === 'healthy' && range !== 'incomplete') return 'healthy';
  return 'incomplete';
}

const severity: Verdict[] = ['unstable', 'offset', 'short', 'unclear', 'incomplete', 'healthy'];
/** The stick that decides what to do next, or null when no stick was tested. */
export function worstStick(r: SessionResult): { stick: 0 | 1; verdict: Verdict } | null {
  return (
    r.sticks
      .map((s) => ({ stick: s.stick, verdict: stickVerdict(s) }))
      .sort((a, b) => severity.indexOf(a.verdict) - severity.indexOf(b.verdict))[0] ?? null
  );
}
