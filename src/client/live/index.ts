import { format, type Layout } from '../../lib/view/dial.ts';
import { setText } from '../../lib/view/dom.ts';
import { buttonNames } from '../../lib/engine/names.ts';
import { directionPoint, directions } from '../../lib/engine/rest.ts';
import { Session } from '../../lib/engine/session.ts';
import { capture } from '../../lib/engine/thresholds.ts';
import type { Frame, Stage } from '../../lib/engine/types.ts';
import { keepUnfinished, unfinished, type Unfinished } from '../../lib/storage/history.ts';
import { headline, renderResults } from '../../lib/view/results.ts';
import { profiles, simulate } from '../../lib/sim/simulate.ts';
import { afterTest } from '../after-test.ts';
import { createCamera } from './camera.ts';
import { createHandControl } from './hand-control.ts';
import { createRecorder } from './recorder.ts';
import { stickView, type StickView } from './stick-view.ts';

type State = 'example' | 'live' | 'testing' | 'result' | 'disconnected' | 'unsupported';
const EXAMPLE_SPEED = 4;
function mount(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const drawing = $<SVGSVGElement>('pad');
  const readouts = [...root.querySelectorAll<HTMLElement>('[data-readout]')];
  const grips = [...root.querySelectorAll<SVGGElement>('[data-dial]')];
  const dials = grips.map((g, i) => stickView(g, readouts[i]!));
  const lamps = [...root.querySelectorAll('[data-button]')];
  const title = $('title');
  const detail = $('detail');
  const step = $('step');
  const bar = $<HTMLProgressElement>('progress');
  const action = $<HTMLButtonElement>('action');
  const second = $<HTMLButtonElement>('second');
  const keys = $('keys');
  const readings = $('readings');
  const pressed = $('pressed');
  const outSeen = $('seen');
  const results = $('results');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const full = root.dataset['live'] === 'full';
  const layout = root.dataset['layout'] as Layout;
  const recorder = createRecorder(root);

  let state: State = 'example';
  let pad: { index: number; id: string; standard: boolean; sticks: number } | null = null;
  let names: string[] = [];
  let session: Session | null = null;
  let example: { frames: Frame[]; at: number; start: number } | null = null;
  let stage = -1;
  let onAction = () => {};
  let onSecond = () => {};
  /** Sticks whose last test was unclear, so a second one can say so. */
  const unclear = new Set<number>();

  const say = (a: string, b: string) => {
    setText(title, a);
    setText(detail, b);
  };
  const setState = (s: State) => {
    state = s;
    root.dataset['state'] = s;
  };
  const both = (f: (d: StickView) => void) => dials.forEach(f);
  /** Buttons the browser has reported since this controller was connected. */
  const seen = new Set<number>();
  function light(down: boolean[]) {
    for (const l of lamps) {
      const i = Number(l.getAttribute('data-button'));
      l.classList.toggle('lit', !!down[i]);
    }
    down.forEach((d, i) => d && i < 16 && seen.add(i));
    setText(outSeen, String(seen.size));
  }

  const camera = createCamera(drawing, layout, calm);
  const hand = createHandControl({
    drawing,
    grips,
    views: dials,
    layout,
    calm,
    free: () => !pad && !session,
    say,
  });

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
      const x = f.axes[i * 2];
      const y = f.axes[i * 2 + 1];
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
    const s = session!;
    const a = s.active!;
    if (stage !== s.index) {
      stage = s.index;
      root.dataset['stage'] = a.kind;
      both((d) => d.clear());
      clearTestMarks();
      step.hidden = bar.hidden = false;
      camera.look(a.kind === 'rest' || a.kind === 'range' ? a.stick : null);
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
      setText(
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
      const dial = dials[a.stick]!;
      const d = directionPoint(a.run.target % capture.directions);
      const way = directions[a.run.target % capture.directions]!;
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

  /** `pressed` means a button ended the test, so the hand is still on the mouse. */
  function finish(pressed = false) {
    const s = session!;
    const simulated = !!example;
    example = null;
    clearTestMarks();
    camera.look(null);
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
      hand.restLeftAt(first?.rest);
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
      recorder.offer();
    }
    both((d) => d.clear());
    session = null;
    // A smooth scroll would slide the buttons away from under the next press.
    results.scrollIntoView({ block: 'nearest', behavior: pressed || calm.matches ? 'auto' : 'smooth' });
  }

  function feed(f: Frame) {
    session!.feed(f);
    if (session!.done) finish();
  }
  function skipStep() {
    if (!session) return;
    recorder.skip();
    session.next();
    if (session.done) finish(true);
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
    recorder.start(pad.id, stages, !!from);
    begin(stages, from);
  }

  const usual = () =>
    actions(['Start the quick check', () => start(true)], ['Start the full test', () => start(false)]);

  function live(message: string, more: string) {
    session = null;
    example = null;
    clearTestMarks();
    both((d) => d.clear());
    camera.look(null);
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
      setText(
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
    const during = state === 'testing';
    const kept = during && session?.active?.kind !== 'quick' && (session?.index ?? 0) > 0;
    pad = null;
    session = null;
    clearTestMarks();
    camera.look(null);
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
      else hand.settle();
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
          recorder.add(f);
          feed(f);
        }
        follow(f);
        if (session?.active) showStage();
      }
    }
    camera.glide();
    requestAnimationFrame(poll);
  }
  function exampleOnly(now: number) {
    if (example) stepExample(now);
    else hand.settle();
    camera.glide();
    requestAnimationFrame(exampleOnly);
  }

  action.addEventListener('click', () => onAction());
  second.addEventListener('click', () => onSecond());
  actions(['Play the example', play]);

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
