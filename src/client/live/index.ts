import { format, type Layout } from '../../lib/view/dial.ts';
import { onPress, setText } from '../../lib/view/dom.ts';
import { buttonNames } from '../../lib/engine/names.ts';
import { PadWatch } from '../../lib/engine/pads.ts';
import { directionPoint } from '../../lib/engine/rest.ts';
import { Session } from '../../lib/engine/session.ts';
import { capture } from '../../lib/engine/thresholds.ts';
import type { Frame, Stage } from '../../lib/engine/types.ts';
import { guide } from '../../lib/view/guide.ts';
import { keepUnfinished, unfinished, type Unfinished } from '../../lib/storage/history.ts';
import { headline, renderResults } from '../../lib/view/results.ts';
import { profiles, simulate } from '../../lib/sim/simulate.ts';
import { afterTest } from '../after-test.ts';
import { keepAwake } from '../wake.ts';
import { createCamera } from './camera.ts';
import { createFinder, shortName } from './finder.ts';
import { createHandControl } from './hand-control.ts';
import { createRecorder } from './recorder.ts';
import { stickView, type StickView } from './stick-view.ts';

type State = 'waiting' | 'demo' | 'live' | 'testing' | 'result' | 'disconnected' | 'unsupported';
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
  const third = $<HTMLButtonElement>('third');
  const count = $('count');
  const source = $('source');
  const sourceDetail = $('source-detail');
  const last = $('last');
  const keys = $('keys');
  const readings = $('readings');
  const outSeen = $('seen');
  const results = $('results');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const full = root.dataset['live'] === 'full';
  const buyer = root.dataset['buyer'] !== undefined;
  const layout = root.dataset['layout'] as Layout;
  const recorder = createRecorder(root);
  const watch = new PadWatch<Gamepad>();

  let state: State = 'waiting';
  let pad: { index: number; id: string; standard: boolean; sticks: number } | null = null;
  let names: string[] = [];
  let session: Session | null = null;
  let example: { frames: Frame[]; at: number; start: number } | null = null;
  let stage = -1;
  let onAction = () => {};
  let onSecond = () => {};
  let onThird = () => {};
  /** The page was in the background during the part that is running now. */
  let paused = false;
  /** Sticks whose last test was unclear, so a second one can say so. */
  const unclear = new Set<number>();

  const say = (a: string, b: string) => {
    setText(title, a);
    setText(detail, b);
  };
  /** Every state names the source of the numbers on screen. */
  const setState = (s: State) => {
    state = s;
    root.dataset['state'] = s;
    keepAwake(s === 'testing' && !example);
    const simulated = s === 'demo' || !!example;
    root.toggleAttribute('data-simulated', simulated);
    const counting = simulated || !!pad;
    both((d) => d.count(counting));
    if (!counting) setText(outSeen, '—');
    if (simulated) {
      setText(source, 'Simulated example');
      setText(sourceDetail, 'Not your controller');
    } else if (pad) {
      setText(source, 'Live');
      setText(sourceDetail, `Controller ${pad.index + 1}: ${shortName(pad.id)}`);
    } else {
      setText(source, s === 'disconnected' ? 'Disconnected' : 'Waiting for input');
      setText(sourceDetail, 'No reading yet');
    }
  };
  const both = (f: (d: StickView) => void) => dials.forEach(f);
  /** Buttons the browser has reported since this controller was connected. */
  const seen = new Set<number>();
  let before: boolean[] = [];
  function light(down: boolean[]) {
    // On an unknown layout nobody can say which button on the drawing was pressed.
    if (example || pad?.standard || !pad)
      for (const l of lamps) {
        const i = Number(l.getAttribute('data-button'));
        l.classList.toggle('lit', !!down[i]);
      }
    const total = pad?.standard === false ? down.length : Math.min(16, down.length);
    down.forEach((d, i) => {
      if (!d || i >= total) return;
      seen.add(i);
      if (!before[i]) setText(last, `Last: ${names[i] ?? `Button ${i + 1}`}`);
    });
    before = down;
    if (total) setText(outSeen, `${seen.size}/${total}`);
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
    onHold: () => {
      if (state === 'demo') return;
      setState('demo');
      actions(['Exit the example', exitDemo, false], ['Play the whole test', play]);
    },
  });

  const finder = createFinder(root, (g) => {
    if (!session || example) connect(g);
  });

  type Choice = [label: string, run: () => void, primary?: boolean];
  /** The first button is the main one. The others look like links. */
  const actions = (a: Choice, b?: Choice | null, c?: Choice) => {
    action.textContent = a[0];
    action.classList.toggle('primary', a[2] ?? true);
    onAction = a[1];
    for (const [button, choice] of [
      [second, b],
      [third, c],
    ] as const) {
      button.textContent = choice?.[0] ?? '';
      button.hidden = !choice;
      button.classList.toggle('plain', !choice?.[2]);
    }
    onSecond = b?.[1] ?? (() => {});
    onThird = c?.[1] ?? (() => {});
  };

  function follow(f: Frame) {
    dials.forEach((d, i) => {
      const x = f.axes[i * 2];
      const y = f.axes[i * 2 + 1];
      if (x !== undefined && y !== undefined) d.follow({ x, y });
    });
    light(f.buttons.map((b) => b.pressed));
  }

  function clearTestMarks() {
    if (!session?.active) delete root.dataset['stage'];
    [step, bar, keys, count].forEach((e) => {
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
    paused = false;
    finder.close();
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
      step.hidden = bar.hidden = count.hidden = false;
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
      // Each button keeps its place from step to step, so a second click cannot land on another one.
      if (example) actions(['Skip to the result', skipExample, false], ['Exit the example', exitDemo]);
      else if (a.kind === 'quick') actions(['End test', stop, false]);
      else if (a.kind === 'rest')
        actions(['Repeat direction', () => a.run.redo(), false], ['Skip step', skipStep], ['End test', stop]);
      else if (a.kind === 'range')
        actions(['Repeat step', () => s.restart(), false], ['Skip step', skipStep], ['End test', stop]);
      else if (buyer)
        actions(['It does not respond', () => a.run.giveUp(), false], ['Skip step', skipStep], ['End test', stop]);
      else actions(['Finish', skipStep], null, ['End test', stop]);
      remember();
    }
    bar.value = s.progress;
    if (
      paused &&
      ((a.kind === 'rest' && a.run.phase !== 'push') ||
        (a.kind === 'quick' && a.run.elapsed > 0) ||
        a.kind === 'range' ||
        a.kind === 'buttons')
    )
      paused = false;
    const g = guide(s, names, paused);
    setText(step, `${example ? 'Simulated example. ' : ''}${g.step}`);
    setText(count, g.count);
    say(g.title, g.detail);
    if (a.kind === 'rest')
      dials[a.stick]!.aim(a.run.phase === 'push' ? directionPoint(a.run.target % capture.directions) : null);
    else if (a.kind === 'range') dials[a.stick]!.reach(a.run.sectors);
    else if (a.kind === 'buttons' && a.run.buttons.length) {
      const waiting = new Set(a.run.waiting);
      [...keys.children].forEach((li, i) => {
        li.classList.toggle('seen', i < a.run.buttons.length && !waiting.has(i));
        li.classList.toggle('asked', i === a.run.target);
      });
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
      setState('demo');
      say(
        'This is what drift looks like',
        `The simulated stick was let go, but it still rests ${format(first?.offset ?? 0)} from center. The full result is below.`,
      );
      actions(['Play it again', play, false], ['Exit the example', exitDemo]);
    } else {
      setState('result');
      say(headline(s.result), 'The full result is below. The drawing is live again.');
      if (s.result.quick)
        actions(['Start full test', () => start(false)], ['Repeat the quick check', () => start(true)]);
      else {
        actions(['Test again', () => start(false)], ['Start quick check', () => start(true)]);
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
  /** Clears everything that was simulated. */
  function exitDemo() {
    example = null;
    session = null;
    clearTestMarks();
    camera.look(null);
    results.hidden = true;
    both((d) => d.clear());
    light([]);
    hand.reset();
    waiting();
  }
  function waiting() {
    setState('waiting');
    setText(last, 'Press each one once');
    say(
      'Connect by USB or Bluetooth, then press any button',
      'The browser sees a controller only after you press something on it.',
    );
    actions(['Controller not detected?', finder.open, false], ['Try a simulated example', play]);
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
    const buttonStage = (): Stage => {
      if (!buyer) return { kind: 'buttons' };
      const order = Array.from({ length: 16 }, (_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
      return { kind: 'buttons', order };
    };
    const stages: Stage[] =
      from?.stages ??
      (quick ? [{ kind: 'quick' }] : full ? [...each('rest'), ...each('range'), buttonStage()] : each('rest'));
    if (!from) void keepUnfinished(null);
    recorder.start(pad.id, stages, !!from);
    begin(stages, from);
  }

  const usual = () => actions(['Start quick check', () => start(true)], ['Start full test', () => start(false), true]);

  function live(message: string, more: string) {
    session = null;
    example = null;
    clearTestMarks();
    both((d) => d.clear());
    camera.look(null);
    setState('live');
    say(message, more);
    if (pad!.standard && pad!.sticks) usual();
    else actions(['Clear the trace', () => both((d) => d.clear()), false]);
  }

  function stop() {
    void keepUnfinished(null);
    live('Test ended', 'It has no result, and nothing was kept. Start again when you are ready.');
  }

  function connect(g: Gamepad) {
    pad = {
      index: g.index,
      id: g.id,
      standard: g.mapping === 'standard',
      sticks: Math.min(2, Math.floor(g.axes.length / 2)),
    };
    names = pad.standard ? buttonNames(g.id) : [];
    unclear.clear();
    results.hidden = true;
    seen.clear();
    before = [];
    light([]);
    setText(outSeen, '—');
    setText(last, 'Press each one once');
    hand.reset();
    finder.close();
    readouts.forEach((r, i) => {
      setText(
        r.querySelector('[data-name]')!,
        pad!.standard ? ['Left stick', 'Right stick'][i]! : `Axes ${i * 2 + 1} and ${i * 2 + 2}`,
      );
      r.hidden = pad!.sticks <= i;
    });
    // The drawing now follows a real controller, so it can no longer be moved by hand.
    grips.forEach((g) => g.setAttribute('tabindex', '-1'));
    if (!pad.sticks)
      live(
        'Controller connected, but it reports no sticks',
        'Its buttons still light up here. If it has sticks, connect it the other way, by USB or Bluetooth, or try a second browser.',
      );
    else if (pad.standard) {
      live(
        'Controller connected',
        `Ready to measure. The quick check takes 3 seconds and the full test about ${full ? 'two minutes' : '30 seconds'}.`,
      );
      const id = g.id;
      void unfinished(location.pathname, id).then((u) => {
        if (!u || state !== 'live' || pad?.id !== id) return;
        say(
          'You have an unfinished test',
          `${u.index} of ${u.stages.length} steps are done. Continue only if this is the same controller.`,
        );
        actions(['Continue the test', () => start(false, u)], ['Start again', () => start(false)]);
      });
    } else
      live(
        'Controller connected with an unknown layout',
        'Your browser does not know which stick or button is which, so you see raw numbers and the guided test is off. Connect it the other way, by USB or Bluetooth, or try a second browser. If the controller has a mode switch, try its PC mode.',
      );
  }

  function disconnect() {
    const during = state === 'testing';
    watch.lost();
    const kept = during && session?.active?.kind !== 'quick' && (session?.index ?? 0) > 0;
    pad = null;
    session = null;
    clearTestMarks();
    camera.look(null);
    both((d) => d.clear());
    seen.clear();
    light([]);
    grips.forEach((g) => g.setAttribute('tabindex', '0'));
    setState('disconnected');
    say(
      'Controller disconnected',
      `${during ? (kept ? 'The finished steps are kept, and there is no result yet. ' : 'The test stopped and has no result. ') : ''}Reconnect it and press any button to continue.${watch.others ? ' To use another connected controller, press a button on that one.' : ''}`,
    );
    actions(['Controller not detected?', finder.open, false], ['Try a simulated example', play]);
  }

  function poll(now: number) {
    const g = navigator.getGamepads();
    watch.read(g);
    // During a test the choice is fixed, so another controller cannot join the same run.
    if (!session || example) finder.update(g, pad?.index ?? null);
    if (!pad) {
      const found = watch.first();
      if (found) connect(found);
      else if (example) stepExample(now);
      else hand.settle();
    } else {
      const p = g[pad.index];
      const other = session ? undefined : watch.other(pad.index);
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

  onPress(action, () => onAction());
  onPress(second, () => onSecond());
  onPress(third, () => onThird());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session && !example) paused = true;
  });
  // Not for visitors: it opens only from an address that ends in #record.
  root.querySelector('[data-recorder]')?.toggleAttribute('hidden', location.hash !== '#record');
  waiting();

  if (typeof navigator.getGamepads === 'function') requestAnimationFrame(poll);
  else {
    setState('unsupported');
    say(
      'This browser cannot read controllers',
      'Open this page in a current version of Chrome, Edge, Firefox or Safari. You can still try the simulated example.',
    );
    actions(['Try a simulated example', play, false]);
    requestAnimationFrame(exampleOnly);
  }
}
document.querySelectorAll<HTMLElement>('[data-live]').forEach(mount);
