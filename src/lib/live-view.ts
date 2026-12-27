import { afterTest } from './after-test';
import { R, STICKS, distance, format, tickPath, toDial, tracePath, view, type Box, type Point } from './dial';
import { buttonNames } from './engine/names.ts';
import { directionPoint, directions } from './engine/rest.ts';
import { Session } from './engine/session.ts';
import { ENGINE_VERSION, capture } from './engine/thresholds.ts';
import type { Frame, Stage } from './engine/types.ts';
import { keepUnfinished, unfinished, type Unfinished } from './history';
import { pack, sampleRate, type Recording } from './recording';
import { headline, renderResults } from './results';
import { profiles, simulate } from './sim/simulate.ts';
import { good, worn } from '../data/example';

type State = 'example' | 'live' | 'testing' | 'result' | 'disconnected' | 'unsupported';
const TRACE_LENGTH = 260;
const EXAMPLE_SPEED = 4;
const set = (e: Element, v: string) => {
  if (e.textContent !== v) e.textContent = v;
};

/** One stick on the drawing, with its numbers. It remembers its own trace. */
function dialView(root: Element, readout: Element) {
  const $ = <T extends Element>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const cap = $<SVGGElement>('cap'),
    dot = $<SVGCircleElement>('dot'),
    trace = $<SVGPathElement>('trace'),
    reached = $<SVGPathElement>('reached'),
    target = $<SVGCircleElement>('target');
  const [outDistance, outX, outY] = ['distance', 'x', 'y'].map((n) => readout.querySelector(`[data-${n}]`)!);
  let points: Point[] = [],
    drawn = '';
  return {
    clear() {
      points = [];
      drawn = '';
      trace.setAttribute('d', '');
    },
    draw(p: Point) {
      const q = toDial(p),
        key = `${q.x} ${q.y}`;
      if (key === drawn) return;
      drawn = key;
      cap.setAttribute('transform', `translate(${key})`);
      dot.setAttribute('cx', String(q.x));
      dot.setAttribute('cy', String(q.y));
      trace.setAttribute('d', tracePath(points));
      set(outDistance!, format(distance(p)));
      set(outX!, format(p.x));
      set(outY!, format(p.y));
    },
    follow(p: Point) {
      const last = points.at(-1);
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.004) {
        points.push(p);
        if (points.length > TRACE_LENGTH) points.shift();
      }
      this.draw(p);
    },
    aim(p: Point | null) {
      target.toggleAttribute('hidden', !p);
      if (p) {
        target.setAttribute('cx', String(p.x * 72));
        target.setAttribute('cy', String(p.y * 72));
      }
    },
    reach(sectors: number[]) {
      reached.setAttribute('d', sectors.map((r, i) => (r ? tickPath(i) : '')).join(''));
    },
  };
}

function mount(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const drawing = $<SVGSVGElement>('pad'),
    readouts = [...root.querySelectorAll<HTMLElement>('[data-readout]')],
    grips = [...root.querySelectorAll<SVGGElement>('[data-dial]')],
    dials = grips.map((g, i) => dialView(g, readouts[i]!)),
    lamps = [...root.querySelectorAll('[data-button]')];
  const title = $('title'),
    detail = $('detail'),
    step = $('step'),
    bar = $<HTMLProgressElement>('progress');
  const action = $<HTMLButtonElement>('action'),
    second = $<HTMLButtonElement>('second');
  const keys = $('keys'),
    readings = $('readings'),
    pressed = $('pressed'),
    outSeen = $('seen'),
    results = $('results');
  const save = root.querySelector<HTMLButtonElement>('[data-save]'),
    condition = root.querySelector<HTMLSelectElement>('[data-condition]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const full = root.dataset['live'] === 'full';

  let state: State = 'example';
  let pad: { index: number; id: string; standard: boolean; sticks: number } | null = null;
  let names: string[] = [];
  let session: Session | null = null;
  let example: { frames: Frame[]; at: number; start: number } | null = null;
  let recording: Recording | null = null;
  let stage = -1;
  let onAction = () => {},
    onSecond = () => {};
  /** Sticks whose last test was unclear, so a second one can say so. */
  const unclear = new Set<number>();

  const say = (a: string, b: string) => {
    set(title, a);
    set(detail, b);
  };
  const setState = (s: State) => {
    state = s;
    root.dataset['state'] = s;
  };
  const both = (f: (d: ReturnType<typeof dialView>) => void) => dials.forEach(f);
  /** Buttons the browser has reported since this controller was connected. */
  const seen = new Set<number>();
  function light(down: boolean[]) {
    for (const l of lamps) {
      const i = Number(l.getAttribute('data-button'));
      l.classList.toggle('lit', !!down[i]);
    }
    down.forEach((d, i) => d && i < 16 && seen.add(i));
    set(outSeen, String(seen.size));
  }

  /** The drawing moves in on one stick while that stick is tested, then back out. */
  let box: Box = view(null),
    goal: Box = box;
  const look = (stick: 0 | 1 | null) => {
    goal = view(stick);
    if (calm.matches) frame(goal);
  };
  function frame(b: Box) {
    box = b;
    drawing.setAttribute('viewBox', b.map((v) => v.toFixed(1)).join(' '));
  }
  function glide() {
    if (box === goal) return;
    const next = box.map((v, i) => v + (goal[i]! - v) * 0.16) as Box;
    frame(next.every((v, i) => Math.abs(v - goal[i]!) < 0.5) ? goal : next);
  }

  type Choice = [label: string, run: () => void, primary?: boolean];
  const actions = (a: Choice, b?: Choice) => {
    action.textContent = a[0];
    action.classList.toggle('primary', a[2] ?? true);
    onAction = a[1];
    second.textContent = b?.[0] ?? '';
    second.hidden = !b;
    onSecond = b?.[1] ?? (() => {});
  };

  function follow(f: Frame) {
    dials.forEach((d, i) => {
      const x = f.axes[i * 2],
        y = f.axes[i * 2 + 1];
      if (x !== undefined && y !== undefined) d.follow({ x, y });
    });
    // On an unknown layout nobody can say which button on the drawing was pressed.
    if (example || pad?.standard) light(f.buttons.map((b) => b.pressed));
  }

  function clearTestMarks() {
    if (!session?.active) delete root.dataset['stage'];
    [step, bar, keys].forEach((e) => {
      e.hidden = true;
    });
    readings.hidden = false;
    both((d) => {
      d.aim(null);
      d.reach([]);
    });
  }

  function begin(stages: Stage[], from?: Unfinished) {
    session = new Session(stages, from);
    stage = -1;
    both((d) => d.clear());
    results.hidden = true;
    // On a small screen the instruction must be visible before the test starts.
    if (matchMedia('(max-width: 900px)').matches || drawing.getBoundingClientRect().bottom > innerHeight)
      requestAnimationFrame(() => $('stage-box').scrollIntoView({ behavior: 'auto' }));
    setState('testing');
  }

  /** Remembers finished steps, so that a refresh does not lose them. */
  function remember() {
    if (example || !session?.active || !pad || session.active.kind === 'quick' || session.index === 0) return;
    void keepUnfinished({
      at: Date.now(),
      path: location.pathname,
      controller: pad.id,
      stages: session.stages,
      index: session.index,
      result: structuredClone(session.result),
    });
  }

  function showStage() {
    const s = session!,
      a = s.active!;
    if (stage !== s.index) {
      stage = s.index;
      root.dataset['stage'] = a.kind;
      both((d) => d.clear());
      clearTestMarks();
      step.hidden = bar.hidden = false;
      look(a.kind === 'rest' || a.kind === 'range' ? a.stick : null);
      if (a.kind === 'buttons') {
        readings.hidden = true;
        keys.hidden = false;
        keys.replaceChildren(
          ...names.slice(0, 16).map((n) => {
            const li = document.createElement('li');
            li.textContent = n;
            return li;
          }),
        );
      }
      const what =
        a.kind === 'buttons'
          ? 'buttons and triggers'
          : a.kind === 'quick'
            ? 'both sticks at rest'
            : `${a.stick ? 'right' : 'left'} stick, ${a.kind === 'rest' ? 'at rest' : 'full range'}`;
      set(
        step,
        `${example ? 'Simulated example. ' : ''}${a.kind === 'quick' ? 'Quick check' : `Step ${s.index + 1} of ${s.stages.length}`}: ${what}`,
      );
      if (example) actions(['Skip to the result', skipExample]);
      else if (a.kind === 'quick') actions(['Stop the test', stop, false]);
      else
        actions(
          [a.kind === 'buttons' ? 'Finish' : 'Skip this step', skipStep, a.kind === 'buttons'],
          ['Stop the test', stop],
        );
      remember();
    }
    bar.value = s.progress;
    if (a.kind === 'quick')
      say('Take your thumbs off both sticks', 'Put the controller down or hold it still for 3 seconds.');
    else if (a.kind === 'rest') {
      const dial = dials[a.stick]!,
        d = directionPoint(a.run.target % capture.directions),
        way = directions[a.run.target % capture.directions]!;
      dial.aim(a.run.phase === 'push' ? d : null);
      if (a.run.phase === 'push') say(`Push ${way}, then let go`, 'Let the stick spring back by itself.');
      else say('Thumb off, hold still', 'Recording where the stick settles. This takes one second.');
    } else if (a.kind === 'range') {
      dials[a.stick]!.reach(a.run.sectors);
      if (a.run.circlesDone) say('Keep circling, a little slower', 'Some marks around the stick are still empty.');
      else
        say(
          `Circle ${a.run.way}, slowly`,
          `Keep the stick against the rim for ${capture.turns} full turns. The marks fill in as you pass them.`,
        );
    } else {
      say(
        'Press every button once',
        'Pull both triggers all the way, then let go. Finish early if your controller has fewer buttons.',
      );
      const waiting = new Set(a.run.waiting);
      if (a.run.buttons.length)
        [...keys.children].forEach((li, i) => li.classList.toggle('seen', i < a.run.buttons.length && !waiting.has(i)));
    }
  }

  function finish() {
    const s = session!,
      simulated = !!example;
    example = null;
    clearTestMarks();
    look(null);
    const first = s.result.sticks[0]?.rest?.measured;
    if (!simulated)
      for (const r of s.result.sticks) {
        if (r.rest?.verdict === 'unclear') {
          r.repeated = unclear.has(r.stick);
          unclear.add(r.stick);
        } else if (r.rest?.measured) unclear.delete(r.stick);
      }
    renderResults(results, s.result, names, simulated);
    results.hidden = false;
    if (simulated) {
      idle[0] = first ? { ...first.rest } : { ...worn };
      light([]);
      setState('example');
      say(
        'This is what drift looks like',
        `The simulated stick was let go, but it still rests ${format(first?.offset ?? 0)} from center. The full result is below.`,
      );
      actions(['Play the example again', play]);
    } else {
      setState('result');
      say(headline(s.result), 'The full result is below. The drawing is live again.');
      if (s.result.quick)
        actions(['Start the full test', () => start(false)], ['Repeat the quick check', () => start(true)]);
      else {
        actions(['Test again', () => start(false)], ['Quick check', () => start(true)]);
        void keepUnfinished(null);
        void afterTest(results, s.result, pad!.id);
      }
      if (save) save.disabled = false;
    }
    both((d) => d.clear());
    session = null;
    results.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  }

  function feed(f: Frame) {
    session!.feed(f);
    if (session!.done) finish();
  }
  function skipStep() {
    if (!session) return;
    recording?.skips.push(recording.frames.length - 1);
    session.next();
    if (session.done) finish();
  }

  function play() {
    const stages: Stage[] = full
      ? [
          { kind: 'rest', stick: 0 },
          { kind: 'range', stick: 0 },
        ]
      : [{ kind: 'rest', stick: 0 }];
    names = buttonNames('');
    example = { frames: simulate(profiles.offset, stages), at: 0, start: performance.now() };
    begin(stages);
    if (calm.matches) skipExample();
  }
  function skipExample() {
    while (example && session) feed(example.frames[example.at++]!);
  }
  function stepExample(now: number) {
    const until = (now - example!.start) * EXAMPLE_SPEED;
    let f: Frame | undefined;
    while (example && session && (f = example.frames[example.at]) && f.t <= until) {
      example.at++;
      feed(f);
      if (session) follow(f);
    }
    if (session?.active) showStage();
  }

  function start(quick: boolean, from?: Unfinished) {
    if (!pad) return;
    const each = (kind: 'rest' | 'range'): Stage[] =>
      Array.from({ length: pad!.sticks }, (_, i) => ({ kind, stick: i as 0 | 1 }));
    const stages: Stage[] =
      from?.stages ??
      (quick ? [{ kind: 'quick' }] : full ? [...each('rest'), ...each('range'), { kind: 'buttons' }] : each('rest'));
    if (!from) void keepUnfinished(null);
    // A continued test has frames missing, so it is not offered as a recording.
    recording = null;
    if (save) {
      save.disabled = true;
      if (!from)
        recording = {
          format: 'bracketsight-recording',
          version: 1,
          engine: ENGINE_VERSION,
          sampleRate: 0,
          controller: pad.id,
          condition: 'unknown',
          stages,
          skips: [],
          frames: [],
        };
    }
    begin(stages, from);
  }

  const usual = () =>
    actions(['Start the quick check', () => start(true)], ['Start the full test', () => start(false)]);

  function live(message: string, more: string) {
    session = null;
    example = null;
    clearTestMarks();
    both((d) => d.clear());
    look(null);
    setState('live');
    say(message, more);
    if (pad!.standard && pad!.sticks) usual();
    else actions(['Clear the trace', () => both((d) => d.clear())]);
  }

  function stop() {
    void keepUnfinished(null);
    live('Test stopped', 'Nothing was kept. Start again when you are ready.');
  }

  function connect(g: Gamepad) {
    pad = {
      index: g.index,
      id: g.id,
      standard: g.mapping === 'standard',
      sticks: Math.min(2, Math.floor(g.axes.length / 2)),
    };
    names = buttonNames(g.id);
    unclear.clear();
    results.hidden = true;
    seen.clear();
    light([]);
    readouts.forEach((r, i) => {
      set(
        r.querySelector('[data-name]')!,
        pad!.standard ? ['Left stick', 'Right stick'][i]! : `Axes ${i * 2 + 1} and ${i * 2 + 2}`,
      );
      r.hidden = pad!.sticks <= i;
    });
    pressed.hidden = !pad.standard;
    // The drawing now follows a real controller, so it can no longer be moved by hand.
    grips.forEach((g) => g.setAttribute('tabindex', '-1'));
    if (!pad.sticks) live('Controller connected, but it reports no sticks', 'Try another controller or browser.');
    else if (pad.standard) {
      live(
        'Controller connected',
        `The drawing follows your controller. The quick check takes 3 seconds and the full test about ${full ? 'two minutes' : '30 seconds'}.`,
      );
      const id = g.id;
      void unfinished(location.pathname, id).then((u) => {
        if (!u || state !== 'live' || pad?.id !== id) return;
        say(
          'You have an unfinished test',
          `${u.index} of ${u.stages.length} steps are done. Continue where you stopped, or start again.`,
        );
        actions(['Continue the test', () => start(false, u)], ['Start again', () => start(false)]);
      });
    } else
      live(
        'Controller connected with an unknown layout',
        'Your browser does not know which stick is which, so the raw axes are shown and the guided test is off.',
      );
  }

  function disconnect() {
    const during = state === 'testing',
      kept = during && session?.active?.kind !== 'quick' && (session?.index ?? 0) > 0;
    pad = null;
    session = null;
    clearTestMarks();
    look(null);
    light([]);
    grips.forEach((g) => g.setAttribute('tabindex', '0'));
    setState('disconnected');
    say(
      'Controller disconnected',
      `${during ? (kept ? 'The finished steps are kept, and there is no result yet. ' : 'The test stopped and has no result. ') : ''}Reconnect it and press any button to continue.`,
    );
    actions(['Play the example', play]);
  }

  function poll(now: number) {
    const g = navigator.getGamepads();
    if (!pad) {
      const found = g.find((p) => p?.connected);
      if (found) connect(found);
      else if (example) stepExample(now);
      else settle();
    } else {
      const p = g[pad.index];
      const other = session
        ? undefined
        : g.find((q) => q?.connected && q.index !== pad!.index && q.buttons.some((b) => b.pressed));
      if (!p?.connected) disconnect();
      else if (other) connect(other);
      else {
        const f: Frame = {
          t: now,
          axes: [...p.axes],
          buttons: p.buttons.map((b) => ({ pressed: b.pressed, value: b.value })),
        };
        if (session) {
          recording?.frames.push(pack(f));
          feed(f);
        }
        follow(f);
        if (session?.active) showStage();
      }
    }
    glide();
    requestAnimationFrame(poll);
  }
  function exampleOnly(now: number) {
    if (example) stepExample(now);
    else settle();
    glide();
    requestAnimationFrame(exampleOnly);
  }

  /** Without a controller, the drawing can be moved by hand. Its left stick is worn and does not come back to the center. */
  const idle: [Point, Point] = [{ ...worn }, { ...good }],
    held: (Point | null)[] = [null, null],
    now: Point[] = idle.map((p) => ({ ...p }));
  function settle() {
    now.forEach((p, i) => {
      const to = held[i] ?? idle[i]!,
        k = calm.matches ? 1 : 0.32;
      p.x += (to.x - p.x) * k;
      p.y += (to.y - p.y) * k;
      if (distance({ x: to.x - p.x, y: to.y - p.y }) < 0.001) Object.assign(p, to);
      dials[i]!.draw(p);
    });
  }
  const loose = () => !pad && !session;
  const letGo = (i: number) => {
    if (!held[i]) return;
    held[i] = null;
    if (!loose()) return;
    const d = format(distance(idle[i]!));
    if (i)
      say('This stick came back to the center', `It reads ${d}. The left stick on this simulated controller does not.`);
    else say('That is stick drift', `You let go, but this simulated stick still rests ${d} from center.`);
  };
  const arrows: Record<string, Point> = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
  };
  grips.forEach((g, i) => {
    const at = (e: PointerEvent) => {
      const m = drawing.getScreenCTM();
      if (!m) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()),
        x = (p.x - STICKS[i]!.x) / (R * 1.5),
        y = (p.y - STICKS[i]!.y) / (R * 1.5),
        d = Math.max(1, Math.hypot(x, y));
      held[i] = { x: x / d, y: y / d };
    };
    g.addEventListener('pointerdown', (e) => {
      if (!loose()) return;
      g.setPointerCapture(e.pointerId);
      at(e);
    });
    g.addEventListener('pointermove', (e) => {
      if (held[i] && g.hasPointerCapture(e.pointerId)) at(e);
    });
    for (const end of ['pointerup', 'pointercancel', 'blur']) g.addEventListener(end, () => letGo(i));
    g.addEventListener('keydown', (e) => {
      const p = arrows[e.key];
      if (!p || !loose()) return;
      e.preventDefault();
      held[i] = p;
    });
    g.addEventListener('keyup', (e) => {
      if (arrows[e.key]) letGo(i);
    });
  });
  action.addEventListener('click', () => onAction());
  second.addEventListener('click', () => onSecond());
  actions(['Play the example', play]);
  save?.addEventListener('click', () => {
    if (!recording) return;
    const url = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ ...recording, sampleRate: sampleRate(recording.frames), condition: condition!.value })],
        { type: 'application/json' },
      ),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `bracketsight-recording-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  if (typeof navigator.getGamepads === 'function') requestAnimationFrame(poll);
  else {
    setState('unsupported');
    say(
      'This browser cannot read controllers',
      'Open this page in a current version of Chrome, Edge, Firefox or Safari. You can still play the example.',
    );
    requestAnimationFrame(exampleOnly);
  }
}
document.querySelectorAll<HTMLElement>('[data-live]').forEach(mount);
