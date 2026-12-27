import type { StickResult } from './session.ts';

export type Finding = { tone: 'ok' | 'warn' | 'fault' | 'none'; title: string; advice: string };

/** Plain words for one stick. "Suggests" and "likely" are deliberate: a reading is not proof. */
export function explain(r: StickResult): Finding[] {
  const out: Finding[] = [];
  const rest = r.rest?.verdict;
  const range = r.range?.verdict;
  if (rest === 'healthy')
    out.push({
      tone: 'ok',
      title: 'Rests close to center, every time',
      advice: 'This suggests a healthy stick. Leave it alone.',
    });
  if (rest === 'offset')
    out.push({
      tone: 'warn',
      title: 'Rests off center, but steadily',
      advice:
        'Clean around it first. Calibration is for a stick that has been replaced: on a worn one it can make things worse.',
    });
  if (rest === 'unstable')
    out.push({
      tone: 'fault',
      title: 'Does not settle in one place',
      advice:
        'This is likely dirt or wear. Clean around it, and if it continues the stick needs replacing. Do not calibrate it.',
    });
  if (rest === 'unclear' && r.repeated)
    out.push({
      tone: 'warn',
      title: 'Sudden jumps again, and the cause is unclear',
      advice:
        'Two tests in a row saw one or two jumps. The readings are below, but they do not point to a cause. Try another cable or browser before you repair anything.',
    });
  else if (rest === 'unclear')
    out.push({
      tone: 'warn',
      title: 'One or two sudden jumps',
      advice: 'That is too few to judge. Run the test again.',
    });
  if (rest === 'incomplete')
    out.push({
      tone: 'none',
      title: 'The rest test was not finished',
      advice: 'There is no result for it. Run the test again to get one.',
    });
  if (range === 'full')
    out.push({ tone: 'ok', title: 'Reaches the edge all the way round', advice: 'Its range looks normal.' });
  if (range === 'short')
    out.push({
      tone: 'warn',
      title: 'Falls short of the edge in places',
      advice:
        'Check that you kept it against the rim, and look for dirt or damage around the stick. Range calibration may help after a stick has been replaced.',
    });
  if (range === 'incomplete')
    out.push({
      tone: 'none',
      title: 'The range test was not finished',
      advice: 'There is no result for it. Run the test again to get one.',
    });
  return out;
}
