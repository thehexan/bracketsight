import { afterTest } from './after-test';
import { distance, format, handPath, tickPath, toDial, tracePath, type Point } from './dial';
import { buttonNames } from './engine/names.ts';
import { directionPoint, directions } from './engine/rest.ts';
import { Session } from './engine/session.ts';
import { ENGINE_VERSION, capture } from './engine/thresholds.ts';
import type { Frame, Stage } from './engine/types.ts';
import { keepUnfinished, unfinished, type Unfinished } from './history';
import { pack, sampleRate, type Recording } from './recording';
import { headline, renderResults } from './results';
import { profiles, simulate } from './sim/simulate.ts';

type State = 'example' | 'live' | 'testing' | 'result' | 'disconnected' | 'unsupported';
const TRACE_LENGTH = 260;
const EXAMPLE_SPEED = 4;
const set = (e: Element, v: string) => {
  if (e.textContent !== v) e.textContent = v;
};

/** One dial on the page. It remembers its own trace. */
function dialView(root: Element) {
  const $ = <T extends Element>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const hand = $<SVGPathElement>('hand'),
    head = $<SVGCircleElement>('head'),
    trace = $<SVGPathElement>('trace');
  const aperture = $<SVGTextElement>('aperture'),
    rest = $<SVGGElement>('rest'),
    ring = rest.querySelector('circle')!;
  const reached = $<SVGPathElement>('reached'),
    target = $<SVGCircleElement>('target');
  let points: Point[] = [];
  const place = (e: Element, p: Point) => {
    e.setAttribute('cx', String(p.x));
    e.setAttribute('cy', String(p.y));
  };
  return {
    clear() {
      points = [];
    },
    draw(p: Point) {
      hand.setAttribute('d', handPath(p));
      place(head, toDial(p));
      trace.setAttribute('d', tracePath(points));
      set(aperture, format(distance(p)));
    },
    follow(p: Point) {
      const last = points.at(-1);
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.004) {
        points.push(p);
        if (points.length > TRACE_LENGTH) points.shift();
      }
      this.draw(p);
    },
    rest(p: Point | null) {
      rest.toggleAttribute('hidden', !p);
      if (p) place(ring, toDial(p));
    },
    aim(p: Point | null) {
      target.toggleAttribute('hidden', !p);
      if (p) place(target, toDial(p));
    },
    reach(sectors: number[]) {
      reached.setAttribute('d', sectors.map((r, i) => (r ? tickPath(i) : '')).join(''));
    },
  };
}

function mount(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const dials = [...root.querySelectorAll('[data-dial]')].map(dialView),
    frame = $('dials');
  const title = $('title'),
    detail = $('detail'),
    step = $('step'),
    bar = $<HTMLProgressElement>('progress');
  const action = $<HTMLButtonElement>('action'),
    second = $<HTMLButtonElement>('second');
  const sticks = $('sticks'),
    keys = $('keys'),
    readings = $('readings'),
    results = $('results');
  const outDistance = $('distance'),
    outX = $('x'),
    outY = $('y');
  const save = root.querySelector<HTMLButtonElement>('[data-save]'),
    condition = root.querySelector<HTMLSelectElement>('[data-condition]');
  const stickButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-stick]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const full = root.dataset['live'] === 'full';

  let state: State = 'example';
  let stick = 0;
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
  /** Both dials when both sticks matter, otherwise one large dial. */
  const show = (view: 'one' | 'two') => {
    frame.dataset['view'] = view;
    frame.dataset['active'] = String(stick);
  };
  type Choice = [label: string, run: () => void, primary?: boolean];
  const actions = (a: Choice, b?: Choice) => {
    action.textContent = a[0];
    action.classList.toggle('primary', a[2] ?? true);
    onAction = a[1];
    second.textContent = b?.[0] ?? '';
    second.hidden = !b;
    onSecond = b?.[1] ?? (() => {});
  };

  function numbers(p: Point) {
    set(outDistance, format(distance(p)));
    set(outX, format(p.x));
    set(outY, format(p.y));
  }
  function follow(f: Frame) {
    dials.forEach((d, i) => {
      const x = f.axes[i * 2],
        y = f.axes[i * 2 + 1];
      if (x === undefined || y === undefined) return;
      d.follow({ x, y });
      if (i === stick) numbers({ x, y });
    });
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
    both((d) => {
      d.clear();
      d.rest(null);
    });
    results.hidden = true;
    sticks.hidden = true;
    // On a small screen the instruction must be visible before the test starts.
    if (title.getBoundingClientRect().top < 0 || matchMedia('(max-width: 1023px)').matches)
      requestAnimationFrame(() => root.scrollIntoView({ behavior: 'auto' }));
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
      if (a.kind === 'rest' || a.kind === 'range') stick = a.stick;
      show(a.kind === 'quick' ? 'two' : 'one');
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
    const dial = dials[stick]!;
    bar.value = s.progress;
    if (a.kind === 'quick')
      say('Take your thumbs off both sticks', 'Put the controller down or hold it still for 3 seconds.');
    else if (a.kind === 'rest') {
      const d = directionPoint(a.run.target % capture.directions),
        way = directions[a.run.target % capture.directions]!;
      dial.aim(a.run.phase === 'push' ? { x: d.x * 0.9, y: d.y * 0.9 } : null);
      if (a.run.phase === 'push') say(`Push ${way}, then let go`, 'Let the stick spring back by itself.');
      else say('Thumb off, hold still', 'Recording where the stick settles. This takes one second.');
    } else if (a.kind === 'range') {
      dial.reach(a.run.sectors);
      if (a.run.circlesDone) say('Keep circling, a little slower', 'Some marks around the dial are still empty.');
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
    stick = 0;
    dials.forEach((d, i) =>
      d.rest((s.result.quick?.[i] ?? s.result.sticks.find((k) => k.stick === i)?.rest?.measured)?.rest ?? null),
    );
    const first = s.result.sticks[0]?.rest?.measured;
    if (simulated && first) {
      dials[0]!.draw(first.rest);
      numbers(first.rest);
    }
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
      show('one');
      setState('example');
      say(
        'This is what drift looks like',
        `The simulated stick was let go, but it still rests ${format(first?.offset ?? 0)} from center. The full result is below.`,
      );
      actions(['Play the example again', play]);
    } else {
      setState('result');
      say(headline(s.result), 'The full result is below. The dial is live again.');
      if (s.result.quick)
        actions(['Start the full test', () => start(false)], ['Repeat the quick check', () => start(true)]);
      else {
        actions(['Test again', () => start(false)], ['Quick check', () => start(true)]);
        void keepUnfinished(null);
        void afterTest(results, s.result, pad!.id);
      }
      if (save) save.disabled = false;
      if (pad) sticks.hidden = pad.sticks < 2;
      show(pad && pad.sticks > 1 ? 'two' : 'one');
      markStick();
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

  const markStick = () => {
    stickButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === stick)));
    frame.dataset['active'] = String(stick);
  };
  const usual = () =>
    actions(['Start the quick check', () => start(true)], ['Start the full test', () => start(false)]);

  function live(message: string, more: string) {
    session = null;
    example = null;
    clearTestMarks();
    both((d) => {
      d.rest(null);
      d.clear();
    });
    stick = 0;
    markStick();
    sticks.hidden = pad!.sticks < 2;
    show(pad!.sticks > 1 ? 'two' : 'one');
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
    stickButtons.forEach((b, i) => {
      b.textContent = pad!.standard ? ['Left stick', 'Right stick'][i]! : `Axes ${i * 2 + 1} and ${i * 2 + 2}`;
    });
    frame.querySelectorAll('figcaption').forEach((c, i) => {
      c.textContent = stickButtons[i]!.textContent;
    });
    if (!pad.sticks) live('Controller connected, but it reports no sticks', 'Try another controller or browser.');
    else if (pad.standard) {
      live(
        'Controller connected',
        `The needles follow your sticks. The quick check takes 3 seconds and the full test about ${full ? 'two minutes' : '30 seconds'}.`,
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
    sticks.hidden = true;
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
    requestAnimationFrame(poll);
  }
  function exampleOnly(now: number) {
    if (example) stepExample(now);
    requestAnimationFrame(exampleOnly);
  }

  stickButtons.forEach((b, i) =>
    b.addEventListener('click', () => {
      stick = i;
      both((d) => d.clear());
      markStick();
    }),
  );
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
