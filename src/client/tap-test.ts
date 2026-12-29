/** Ten paced taps and a hold, for a button that works only sometimes. The measuring is in lib/engine/taps.ts. */
import { buttonNames } from '../lib/engine/names.ts';
import { PadWatch } from '../lib/engine/pads.ts';
import { HOLD_AT, TEST_MS, TapCapture, pace, summarize, type TapResult } from '../lib/engine/taps.ts';
import { el, link, onPress, setText } from '../lib/view/dom.ts';
import { finding } from '../lib/view/report.ts';
import { timeline } from '../lib/view/timeline.ts';
import { shortName } from './live/finder.ts';
import { keepAwake } from './wake.ts';

/** Bumpers and triggers come in pairs, so the other side is the natural comparison. */
const PAIRS: Record<number, number> = { 4: 5, 5: 4, 6: 7, 7: 6, 10: 11, 11: 10 };

function mount(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(n: string) => root.querySelector<T>(`[data-${n}]`)!;
  const [title, detail, step, count, source, sourceDetail] = [
    'title',
    'detail',
    'step',
    'count',
    'source',
    'source-detail',
  ].map((n) => $(n)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const bar = $<HTMLProgressElement>('progress');
  const action = $<HTMLButtonElement>('action');
  const second = $<HTMLButtonElement>('second');
  const results = $('results');
  const watch = new PadWatch<Gamepad>();
  let pad: { index: number; names: string[] } | null = null;
  let chosen: number | null = null;
  let run: TapCapture | null = null;
  let seen = 0;
  let wasDown = false;
  let onAction = () => {};
  let onSecond = () => {};

  const name = (i: number) => pad?.names[i] ?? `Button ${i + 1}`;
  const say = (a: string, b: string) => {
    setText(title, a);
    setText(detail, b);
  };
  const setState = (s: string) => {
    root.dataset['state'] = s;
    keepAwake(s === 'testing');
  };
  type Choice = [label: string, run: () => void];
  const actions = (a: Choice | null, b?: Choice | null, primary = true) => {
    action.hidden = !a;
    action.textContent = a?.[0] ?? '';
    action.classList.toggle('primary', primary);
    onAction = a?.[1] ?? (() => {});
    second.hidden = !b;
    second.textContent = b?.[0] ?? '';
    onSecond = b?.[1] ?? (() => {});
  };
  const quiet = () => {
    run = null;
    step.hidden = bar.hidden = count.hidden = true;
  };

  function choose(i: number) {
    chosen = i;
    seen = 0;
    setText($('name'), name(i));
    setText($('seen'), '0');
    setState('live');
    say(`${name(i)} is chosen`, 'Press another button to change it. The test takes 20 seconds.');
    actions([`Test ${name(i)}`, begin]);
  }
  function begin() {
    results.hidden = true;
    run = new TapCapture();
    seen = 0;
    setText($('seen'), '0');
    step.hidden = bar.hidden = count.hidden = false;
    setText(step, `Testing ${name(chosen!)}`);
    setState('testing');
    actions(['End test', stop], null, false);
    if (matchMedia('(max-width: 900px)').matches) $('stage-box').scrollIntoView({ behavior: 'auto' });
  }
  function stop() {
    quiet();
    setState('live');
    say('Test ended', 'It has no result. Start again when you are ready.');
    actions([`Test ${name(chosen!)}`, begin]);
  }
  function guide(r: TapCapture) {
    const p = r.phase;
    bar.value = Math.min(1, r.t / TEST_MS);
    if (p.kind === 'ready') {
      say('Get ready', `Tap ${name(chosen!)} once each time this says “Tap”.`);
      setText(count, `Starts in ${Math.ceil((pace.leadMs - r.t) / 1000)}`);
    } else if (p.kind === 'tap' || p.kind === 'between') {
      // The detail stays the same for all ten taps, so that a screen reader hears only the prompt.
      say(p.kind === 'tap' ? 'Tap' : 'Wait', 'One normal tap for each prompt.');
      setText(count, `Tap ${p.tap + 1} of ${pace.count}`);
    } else if (p.kind === 'hold-ready') {
      say('Now get ready to hold', 'Press the button and keep it down when this says “Hold”.');
      setText(count, `Hold in ${Math.ceil((HOLD_AT - r.t) / 1000)}`);
    } else if (p.kind === 'hold') {
      say('Hold it down', 'Do not let go yet.');
      setText(count, `${Math.max(0, Math.ceil((HOLD_AT + pace.holdMs - r.t) / 1000))} seconds left`);
    }
  }

  function finish(result: TapResult | null) {
    quiet();
    setState('result');
    if (!result) {
      say('The test was interrupted', 'The page was in the background or paused, so this run has no result.');
      actions([`Test ${name(chosen!)} again`, begin]);
      return;
    }
    const slips = new Set<number>();
    const tested = name(chosen!);
    const other = PAIRS[chosen!];
    const draw = () => {
      const s = summarize(result, slips);
      say(s.title, 'The full result is below.');
      results.replaceChildren(
        el('h2', `${tested}: ${s.title}`),
        el(
          'p',
          `This shows what your browser received. It took a reading about every ${Math.round(result.every)} ms, so a very short press can fall in between. It is not a failure rate.`,
          'result-limit',
        ),
        timeline(result, slips),
        finding(
          { ...s, title: s.tone === 'ok' ? 'Nothing was missed this time' : 'Repeat it before you decide' },
          'h3',
        ),
      );
      const missed = result.seen.flatMap((n, i) => (n === 0 ? [i] : []));
      if (missed.length) {
        const set = el('fieldset', '', 'slips');
        set.append(el('legend', 'Did you skip one of these yourself?'));
        for (const i of missed) {
          const label = el('label');
          const box = el('input');
          box.type = 'checkbox';
          box.checked = slips.has(i);
          box.addEventListener('change', () => {
            if (box.checked) slips.add(i);
            else slips.delete(i);
            draw();
            results.querySelectorAll<HTMLInputElement>('.slips input')[missed.indexOf(i)]?.focus();
          });
          label.append(box, `I did not press at tap ${i + 1}`);
          set.append(label);
        }
        results.append(set);
      }
      const more = el('p', '', 'result-note');
      more.append(
        'Compare it with the same button on the other side before you decide on a repair. ',
        link('Test the whole controller', '/'),
        '.',
      );
      results.append(more);
    };
    draw();
    results.hidden = false;
    results.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    actions(
      [`Test ${tested} again`, begin],
      other === undefined
        ? null
        : [
            `Test ${name(other)} next`,
            () => {
              choose(other);
              begin();
            },
          ],
    );
  }

  function connect(g: Gamepad) {
    // On an unknown layout nobody can say which button is which, so they are numbered.
    const known = g.mapping === 'standard';
    pad = { index: g.index, names: known ? buttonNames(g.id) : [] };
    chosen = null;
    results.hidden = true;
    for (const n of ['name', 'now', 'seen']) setText($(n), '—');
    setText(source, 'Live');
    setText(sourceDetail, `Controller ${g.index + 1}: ${shortName(g.id)}`);
    setState('live');
    say(
      'Controller connected',
      known
        ? 'Now press the button you want to test.'
        : 'Your browser does not know this layout, so its buttons have numbers and no names. Press the one you want to test. The test works the same.',
    );
    actions(null);
  }
  function disconnect() {
    const during = !!run;
    watch.lost();
    quiet();
    pad = null;
    chosen = null;
    root.querySelectorAll('.lit').forEach((e) => e.classList.remove('lit'));
    for (const n of ['name', 'now', 'seen']) setText($(n), '—');
    setState('disconnected');
    setText(source, 'Disconnected');
    setText(sourceDetail, 'No reading yet');
    say(
      'Controller disconnected',
      `${during ? 'The test stopped and has no result. ' : ''}Reconnect it and press the button you want to test.${watch.others ? ' Or press a button on another connected controller.' : ''}`,
    );
    actions(null);
  }

  function poll(now: number) {
    const pads = navigator.getGamepads();
    watch.read(pads);
    const other = pad && !run ? watch.other(pad.index) : undefined;
    const g = other ?? (pad ? pads[pad.index] : watch.first());
    if (pad && !g?.connected) disconnect();
    else if (g) {
      if (!pad || other) connect(g);
      root.querySelectorAll('[data-button]').forEach((e) => {
        e.classList.toggle(
          'lit',
          !!g.buttons[Number(e.getAttribute('data-button'))]?.pressed && g.mapping === 'standard',
        );
      });
      // Only a new press chooses, so a button that is stuck cannot keep the others from being tested.
      const [pressed] = watch.pressed(g.index);
      if (!run && pressed !== undefined && pressed !== chosen) choose(pressed);
      if (chosen !== null) {
        const down = !!g.buttons[chosen]?.pressed;
        setText($('now'), down ? 'Down' : 'Up');
        if (down && !wasDown) setText($('seen'), String(++seen));
        wasDown = down;
        if (run) {
          run.feed(down, now);
          if (run.done) finish(run.result);
          else guide(run);
        }
      }
    }
    requestAnimationFrame(poll);
  }
  onPress(action, () => onAction());
  onPress(second, () => onSecond());
  if (typeof navigator.getGamepads === 'function') requestAnimationFrame(poll);
  else say('This browser cannot read controllers', 'Use a current version of Chrome, Edge, Firefox or Safari.');
}
document.querySelectorAll<HTMLElement>('[data-taps]').forEach(mount);
