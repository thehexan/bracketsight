/** The vibration test. The browser cannot feel anything, so the person's answers are the measurement. */
const motors = ['strong', 'weak'] as const;
export type Motor = (typeof motors)[number];
export type Felt = 'left' | 'right' | 'both' | 'nowhere';
export type Side = 'left' | 'right';
export type Answers = {
  strong?: Felt;
  weak?: Felt;
  steps?: 'yes' | 'no';
  /** Only asked when the browser says that the triggers can vibrate. */
  triggers?: Partial<Record<Side, 'yes' | 'no'>>;
};
export type Effect = { duration: number; startDelay: 0; strongMagnitude: number; weakMagnitude: number };
export const STEPS = [0.25, 0.5, 0.75, 1] as const;
export const PULSE_MS = 900;

/** One motor at a time, so an answer can only be about that motor. */
export const effect = (motor: Motor | 'both', strength: number, duration = PULSE_MS): Effect => {
  const m = Math.max(0, Math.min(1, strength));
  return {
    duration: Math.max(0, Math.min(2000, duration)),
    startDelay: 0,
    strongMagnitude: motor === 'weak' ? 0 : m,
    weakMagnitude: motor === 'strong' ? 0 : m,
  };
};

export type VibrationFinding = { tone: 'ok' | 'warn' | 'fault' | 'none'; title: string; advice: string };
export function judge(a: Answers): VibrationFinding {
  if (!a.strong || !a.weak)
    return { tone: 'none', title: 'The test was not finished', advice: 'Feel for both motors to get a result.' };
  const silent = motors.filter((m) => a[m] === 'nowhere');
  if (silent.length === 2)
    return {
      tone: 'warn',
      title: 'Neither motor was felt',
      advice:
        'Two dead motors at once is less likely than a setting. Check that vibration is on, use a USB cable, and try Chrome or Edge.',
    };
  if (silent.length === 1)
    return {
      tone: 'fault',
      title: `The ${silent[0] === 'strong' ? 'low, heavy' : 'high, light'} motor was not felt`,
      advice:
        'You felt the other one, so the connection works. Repeat the test once. If the same one stays silent, one motor or its wiring may have failed.',
    };
  if (!a.steps)
    return { tone: 'none', title: 'Both motors were felt', advice: 'Try the strength steps to finish the test.' };
  if (a.steps === 'no')
    return {
      tone: 'warn',
      title: 'Both motors work, but the strength did not rise',
      advice: 'Some controllers have only on and off. If yours used to have more, a motor may be weak or loose.',
    };
  return {
    tone: 'ok',
    title: 'Both motors work, and the strength rises',
    advice: 'Vibration looks healthy. If a game still does not vibrate, look in its settings.',
  };
}

/** Runs the motor in one trigger and nothing else. */
export const triggerEffect = (side: Side): Effect & { leftTrigger: number; rightTrigger: number } => ({
  duration: PULSE_MS,
  startDelay: 0,
  strongMagnitude: 0,
  weakMagnitude: 0,
  leftTrigger: side === 'left' ? 1 : 0,
  rightTrigger: side === 'right' ? 1 : 0,
});

/** Null when the triggers were not part of the test. */
export function judgeTriggers({ triggers }: Answers): VibrationFinding | null {
  if (!triggers?.left || !triggers.right) return null;
  const silent = (['left', 'right'] as const).filter((side) => triggers[side] === 'no');
  if (!silent.length)
    return { tone: 'ok', title: 'Both triggers vibrate', advice: 'Each one has its own motor, and you felt both.' };
  if (silent.length === 2)
    return {
      tone: 'warn',
      title: 'Neither trigger was felt',
      advice: 'Rest a finger lightly on each trigger and repeat the test. Use a USB cable if you can.',
    };
  return {
    tone: 'fault',
    title: `The ${silent[0]} trigger was not felt`,
    advice:
      'You felt the other one, so the connection works. Repeat the test. If the same trigger stays silent, its motor may have failed.',
  };
}
