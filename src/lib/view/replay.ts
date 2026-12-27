/** Plays back the moment after a stick was let go, to separate a short bounce from a stick that rests off center. */
import { BOUNCE, bounce, steps } from '../engine/release.ts';
import { directionPoint, directions } from '../engine/rest.ts';
import type { Sample } from '../engine/types.ts';
import { format } from './dial.ts';
import { button, el, setText } from './dom.ts';
import { make, round } from './svg.ts';

const W = 640;
const H = 240;
const SHOWN_MS = 700;
const SHOWN = 0.5;
const SLOWER = 6;
const x = (t: number) => round((Math.min(t, SHOWN_MS) / SHOWN_MS) * W);
const y = (v: number) => round(H / 2 - (Math.max(-SHOWN, Math.min(SHOWN, v)) / SHOWN) * (H / 2 - 12));
let made = 0;

export function releaseReplay(traces: Sample[][], stick: string, zone: number | null) {
  const all = traces.map((t, i) => ({
    way: directions[i]!,
    steps: steps(t, directionPoint(i)),
    bounce: bounce(t, directionPoint(i)),
  }));
  const largest = all.reduce((a, b, i) => ((b.bounce?.past ?? 0) > (all[a]!.bounce?.past ?? 0) ? i : a), 0);
  const box = el('section', '', 'replay');
  const id = `replay-${++made}`;

  const fields = el('div', '', 'fields');
  const wayLabel = el('label', 'Let go from');
  const way = el('select');
  all.forEach((r, i) => {
    const o = el('option', r.way);
    o.value = String(i);
    way.append(o);
  });
  way.value = String(largest);
  wayLabel.append(way);
  const zoneLabel = el('label', 'Try a deadzone');
  const slider = el('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '0.4';
  slider.step = '0.01';
  slider.value = String(zone ?? 0.1);
  zoneLabel.append(slider);
  fields.append(wayLabel, zoneLabel);

  const text = el('p', '', 'replay-text');
  text.id = id;
  const covers = el('p', '', 'replay-zone');
  covers.setAttribute('aria-live', 'polite');
  const svg = make('svg', {
    class: 'replay-plot',
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': `${stick}, position after it was let go`,
    'aria-describedby': id,
  });
  const band = make('rect', { class: 'replay-band', x: 0, width: W });
  const line = make('path', { class: 'replay-line' });
  const dot = make('circle', { class: 'replay-dot', r: 9 });
  svg.append(
    make('rect', { class: 'face', width: W, height: H, rx: 20 }),
    band,
    make('path', { class: 'ring edge', d: `M0 ${H / 2}H${W}` }),
    make('text', { class: 'plot-label', x: 12, y: H / 2 - 8 }, 'center'),
    line,
    dot,
  );

  let playing = 0;
  const now = () => all[Number(way.value)]!;
  const rest = () => {
    cancelAnimationFrame(playing);
    const end = now().steps.findLast((s) => s.t <= SHOWN_MS) ?? { t: 0, v: 0 };
    dot.setAttribute('cx', String(x(end.t)));
    dot.setAttribute('cy', String(y(end.v)));
  };
  function drawZone() {
    const z = Number(slider.value);
    band.setAttribute('y', String(y(z)));
    band.setAttribute('height', String(round(y(-z) - y(z))));
    slider.setAttribute('aria-valuetext', format(z));
    const b = now().bounce;
    setText(
      covers,
      !b
        ? ''
        : b.hides <= z
          ? `A deadzone of ${format(z)} would hide everything after this release. It hides the movement and does not repair it.`
          : `A deadzone of ${format(z)} is too small to hide this release. It would take ${format(b.hides)}.`,
    );
  }
  function draw() {
    const { steps: s, bounce: b, way: from } = now();
    line.setAttribute(
      'd',
      s
        .filter((p) => p.t <= SHOWN_MS)
        .map((p, i) => `${i ? 'L' : 'M'}${x(p.t)} ${y(p.v)}`)
        .join(''),
    );
    const settled = b ? `It settled ${format(Math.abs(b.settled))} from center in that direction.` : '';
    setText(
      text,
      !b
        ? 'There are too few readings of this release to draw a conclusion.'
        : b.past > BOUNCE
          ? `Let go from ${from}, the stick swung ${format(b.past)} past its resting place for about ${Math.round(b.ms)} ms. ${settled}`
          : b.sparse
            ? `No bounce was seen, but there is only one reading every ${Math.round(b.every)} ms, so a short one could be missed. ${settled}`
            : `Let go from ${from}, the stick came back without a clear bounce. ${settled}`,
    );
    rest();
    drawZone();
  }
  const play = button('Play it slowly', () => {
    cancelAnimationFrame(playing);
    const s = now().steps.filter((p) => p.t <= SHOWN_MS);
    const start = performance.now();
    const move = (at: number) => {
      const t = (at - start) / SLOWER;
      const p = s.findLast((q) => q.t <= t) ?? s[0];
      if (!p) return;
      dot.setAttribute('cx', String(x(p.t)));
      dot.setAttribute('cy', String(y(p.v)));
      if (t < s.at(-1)!.t) playing = requestAnimationFrame(move);
    };
    playing = requestAnimationFrame(move);
  });
  play.hidden = matchMedia('(prefers-reduced-motion: reduce)').matches;
  way.addEventListener('change', draw);
  slider.addEventListener('input', drawZone);
  draw();
  box.append(
    el('h4', 'Replay a release'),
    text,
    fields,
    svg,
    el('p', `The first ${SHOWN_MS} ms after letting go. The shaded band is the deadzone.`, 'result-note'),
    covers,
    play,
  );
  return box;
}
