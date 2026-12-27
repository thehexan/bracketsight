// Replays saved recordings through the current engine: node scripts/analyze-recording.ts file.json ...
import { readFileSync } from 'node:fs';
import { Session } from '../src/lib/engine/session.ts';
import { unpack, type Recording } from '../src/lib/storage/recording.ts';

for (const file of process.argv.slice(2)) {
  const r = JSON.parse(readFileSync(file, 'utf8')) as Recording;
  if (r.format !== 'bracketsight-recording' || r.version !== 1) {
    console.error(`${file}: not a recording this script can read`);
    process.exitCode = 1;
    continue;
  }
  const s = new Session(r.stages);
  r.frames.forEach((f, i) => {
    s.feed(unpack(f));
    r.skips.filter((k) => k === i).forEach(() => s.next());
  });
  while (!s.done) s.next();
  console.log(
    `\n${file}\n${r.controller}\nKnown condition: ${r.condition}. Recorded with engine ${r.engine}, replayed with ${s.result.engine}. ${r.sampleRate} frames a second.`,
  );
  for (const k of s.result.sticks) {
    const n = (v: number) => v.toFixed(4);
    console.log(k.stick ? 'Right stick' : 'Left stick');
    if (k.rest)
      console.log(
        `  rest: ${k.rest.verdict}`,
        k.rest.measured
          ? `offset ${n(k.rest.measured.offset)}, scatter ${n(k.rest.measured.scatter)}, jitter ${n(k.rest.measured.jitter)}, spikes ${k.rest.measured.spikes}`
          : '',
      );
    if (k.range)
      console.log(
        `  range: ${k.range.verdict}`,
        k.range.measured
          ? `reach ${n(k.range.measured.minReach)} to ${n(k.range.measured.maxReach)}, circularity ${n(k.range.measured.circularity)}`
          : '',
      );
  }
}
