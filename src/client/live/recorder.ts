import { ENGINE_VERSION } from '../../lib/engine/thresholds.ts';
import type { Frame, Stage } from '../../lib/engine/types.ts';
import { pack, sampleRate, type Recording } from '../../lib/storage/recording.ts';

/** Preview builds can save a test, so that the limits can be tuned with real controllers. */
export function createRecorder(root: HTMLElement) {
  const save = root.querySelector<HTMLButtonElement>('[data-save]');
  const condition = root.querySelector<HTMLSelectElement>('[data-condition]');
  let recording: Recording | null = null;

  save?.addEventListener('click', () => {
    if (!recording) return;
    const file = { ...recording, sampleRate: sampleRate(recording.frames), condition: condition!.value };
    const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `bracketsight-recording-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  return {
    /** A continued test has frames missing, so it is not offered as a recording. */
    start(controller: string, stages: Stage[], continued: boolean) {
      recording = null;
      if (!save) return;
      save.disabled = true;
      if (continued) return;
      recording = {
        format: 'bracketsight-recording',
        version: 1,
        engine: ENGINE_VERSION,
        sampleRate: 0,
        controller,
        condition: 'unknown',
        stages,
        skips: [],
        frames: [],
      };
    },
    add(f: Frame) {
      recording?.frames.push(pack(f));
    },
    skip() {
      recording?.skips.push(recording.frames.length - 1);
    },
    offer() {
      if (save) save.disabled = false;
    },
  };
}
