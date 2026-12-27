/**
 * Starting values from the specification. They are engineering guesses, not a
 * published standard. Tune them with recordings of real controllers.
 */
export const ENGINE_VERSION = '0.2';
export const thresholds = {
  offset: 0.05,
  scatter: 0.03,
  jitter: 0.012,
  spikeDistance: 0.05,
  spikeCount: 3,
  minReach: 0.92,
  coverage: 0.95,
  doublePressMs: 40,
  triggerReturn: 0.03,
} as const;

/** How the guided test decides what the person is doing. Not used to judge the controller. */
export const capture = {
  directions: 8,
  settleMs: 400,
  recordMs: 600,
  beforeReleaseMs: 100,
  quickMs: 3000,
  minSamples: 15,
  /** A longer gap between frames means the page was not running. */
  maxGapMs: 120,
  pushRadius: 0.65,
  pushAngle: Math.PI / 5,
  releaseDrop: 0.35,
  /** Movement this long during a recording is a thumb, not a spike. */
  touchMs: 80,
  sectors: 72,
  /** A sector counts as reached only when the stick is well away from center. */
  sectorRadius: 0.3,
  turns: 2,
} as const;
