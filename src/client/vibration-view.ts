import { button, el, link, setText } from '../lib/view/dom.ts';
import { shortName } from './live/finder.ts';
import { PadWatch } from '../lib/engine/pads.ts';
import { keepAwake } from './wake.ts';
import {
  PULSE_MS,
  STEPS,
  effect,
  judge,
  judgeTriggers,
  triggerEffect,
  type Answers,
  type Effect,
  type Felt,
  type Motor,
  type Side,
} from '../lib/engine/vibration.ts';

type Actuator = {
  playEffect(type: 'dual-rumble' | 'trigger-rumble', params: Effect): Promise<string>;
  reset?(): Promise<string>;
  effects?: readonly string[];
};
type Rumbling = Gamepad & { vibrationActuator?: Actuator | null };
const words: Record<Motor, string> = { strong: 'low, heavy', weak: 'high, light' };

function mount(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(n: string) => root.querySelector<T>(`[data-${n}]`)!;
  const title = $('title');
  const detail = $('detail');
  const step = $('step');
  const answersBox = $('answers');
  const results = $('results');
  const action = $<HTMLButtonElement>('action');
  const second = $<HTMLButtonElement>('second');
  const source = $('source');
  const sourceDetail = $('source-detail');
  /** Whose vibration this is, always visible in the dark strip. */
  const from = (a: string, b: string) => {
    setText(source, a);
    setText(sourceDetail, b);
    root.toggleAttribute('data-simulated', a === 'Demonstration');
  };
  const watch = new PadWatch<Gamepad>();
  let index: number | null = null;
  let answers: Answers = {};
  let run = 0;
  let onAction = () => {};
  const say = (a: string, b: string) => {
    title.textContent = a;
    detail.textContent = b;
  };
  const act = (label: string, f: () => void, primary = true) => {
    action.textContent = label;
    action.classList.toggle('primary', primary);
    action.hidden = false;
    onAction = f;
  };
  const triggersCanShake = () => !!pad()?.vibrationActuator?.effects?.includes('trigger-rumble');
  const pad = () => (index === null ? null : (navigator.getGamepads()[index] as Rumbling | null));
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const lightTrigger = (side: Side | null) => {
    root.querySelector('[data-button="6"]')?.classList.toggle('lit', side === 'left');
    root.querySelector('[data-button="7"]')?.classList.toggle('lit', side === 'right');
  };
  /** Lights the drawing. Which handle holds which motor is not in the standard, so both light up. */
  const light = (on: Motor | 'both' | null, strength = 1) => {
    lightTrigger(null);
    root.dataset['buzz'] = on ?? '';
    root.dataset['strength'] = String(strength);
  };

  function quiet() {
    run++;
    light(null);
    void pad()
      ?.vibrationActuator?.reset?.()
      .catch(() => {});
  }
  /** 'stopped' means the person or a new step ended it. Only 'failed' is the browser's doing. */
  async function pulse(play: (() => Promise<string> | undefined) | null): Promise<'done' | 'stopped' | 'failed'> {
    const mine = run;
    if (play) {
      let answer: string | undefined;
      try {
        answer = await play();
      } catch {
        /* reported below */
      }
      if (mine === run && answer === undefined) return 'failed';
    } else await wait(PULSE_MS);
    if (mine !== run) return 'stopped';
    light(null);
    return 'done';
  }
  const shake = (motor: Motor | 'both', strength: number) => {
    light(motor, strength);
    return pulse(() => pad()?.vibrationActuator?.playEffect('dual-rumble', effect(motor, strength)));
  };
  const shakeTrigger = (side: Side) => {
    lightTrigger(side);
    return pulse(() => pad()?.vibrationActuator?.playEffect('trigger-rumble', triggerEffect(side)));
  };
  function ask(text: string, more: string, options: [string, () => void][]) {
    say(text, more);
    answersBox.replaceChildren(...options.map(([t, f]) => button(t, f)));
    answersBox.hidden = false;
  }
  const label = (n: number, t: string) => {
    step.hidden = false;
    step.textContent = `Step ${n} of ${triggersCanShake() ? 5 : 3}: ${t}`;
  };
  const failed = () => {
    quiet();
    ready();
    say(
      'The browser could not run the motor',
      'Reconnect the controller with a USB cable, then try again. If it still fails, use Chrome or Edge on a computer.',
    );
  };

  async function feel(motor: Motor) {
    run++;
    answersBox.hidden = true;
    second.hidden = false;
    label(motor === 'strong' ? 1 : 2, `${words[motor]} motor`);
    say('Hold the controller in both hands', `The ${words[motor]} motor is running now.`);
    act('Run it again', () => void feel(motor), false);
    const end = await shake(motor, 1);
    if (end === 'failed' && pad()) failed();
    if (end !== 'done') return;
    const answer = (f: Felt) => () => {
      answers[motor] = f;
      if (motor === 'strong') void feel('weak');
      else if (answers.strong === 'nowhere' && f === 'nowhere') finish();
      else void steps();
    };
    ask(
      'Where did you feel it?',
      'Either motor can shake the whole controller, so choose the side where it is strongest.',
      [
        ['Left side', answer('left')],
        ['Right side', answer('right')],
        ['Both sides', answer('both')],
        ['Nowhere', answer('nowhere')],
      ],
    );
  }
  async function steps() {
    run++;
    const mine = run;
    answersBox.hidden = true;
    label(3, 'strength');
    act('Run it again', () => void steps(), false);
    for (const [i, s] of STEPS.entries()) {
      say('Feel for four steps', `Step ${i + 1} of 4, at ${s * 100}%.`);
      const end = await shake('both', s);
      if (end === 'failed' && pad()) failed();
      if (end !== 'done') return;
      await wait(250);
      if (mine !== run) return;
    }
    ask('Did it get stronger each time?', 'Four pulses, from a quarter of full strength to all of it.', [
      [
        'Yes',
        () => {
          answers.steps = 'yes';
          afterSteps();
        },
      ],
      [
        'No',
        () => {
          answers.steps = 'no';
          afterSteps();
        },
      ],
    ]);
  }
  const afterSteps = () => (triggersCanShake() ? void feelTrigger('left') : finish());
  async function feelTrigger(side: Side) {
    run++;
    answersBox.hidden = true;
    label(side === 'left' ? 4 : 5, `${side} trigger`);
    say(`Rest a finger on the ${side} trigger`, 'Its own small motor is running now. Do not pull it.');
    act('Run it again', () => void feelTrigger(side), false);
    const end = await shakeTrigger(side);
    if (end === 'failed' && pad()) failed();
    if (end !== 'done') return;
    const answer = (felt: 'yes' | 'no') => () => {
      answers.triggers = { ...answers.triggers, [side]: felt };
      if (side === 'left') void feelTrigger('right');
      else finish();
    };
    ask(`Did the ${side} trigger shake?`, 'It is a light buzz under your finger, not in the handle.', [
      ['Yes', answer('yes')],
      ['No', answer('no')],
    ]);
  }
  function finish() {
    keepAwake(false);
    quiet();
    step.hidden = answersBox.hidden = second.hidden = true;
    const f = judge(answers);
    const triggers = judgeTriggers(answers);
    const boxes = [f, ...(triggers ? [triggers] : [])].map((one) => {
      const box = el('div', '', `finding ${one.tone}`);
      box.append(el('h3', one.title), el('p', one.advice));
      return box;
    });
    results.replaceChildren(el('h2', 'Vibration result'), ...boxes);
    if (answers.strong && answers.weak)
      results.append(
        el(
          'p',
          `You felt the low, heavy motor ${place(answers.strong)}, and the high, light one ${place(answers.weak)}.`,
        ),
      );
    const more = el(
      'p',
      'This result is your own report. The browser cannot tell whether a motor really moved. ',
      'result-note',
    );
    more.append(link('Test the sticks and buttons too', '/'), '.');
    results.append(more);
    results.hidden = false;
    say(f.title, 'The full result is below.');
    act('Test again', begin);
  }
  const place = (f: Felt) =>
    ({ left: 'on the left', right: 'on the right', both: 'on both sides', nowhere: 'nowhere' })[f];

  function begin() {
    keepAwake(true);
    answers = {};
    results.hidden = true;
    void feel('strong');
  }
  function ready() {
    keepAwake(false);
    step.hidden = answersBox.hidden = second.hidden = true;
    root.dataset['state'] = 'ready';
    say(
      'Controller connected',
      `The test runs ${triggersCanShake() ? 'five' : 'three'} short steps. You can stop at any time.`,
    );
    act('Start the vibration test', begin);
  }
  function connected(p: Rumbling) {
    index = p.index;
    from('Live', `Controller ${p.index + 1}: ${shortName(p.id)}`);
    quiet();
    results.hidden = true;
    if (p.vibrationActuator && typeof p.vibrationActuator.playEffect === 'function') ready();
    else {
      root.dataset['state'] = 'unsupported';
      step.hidden = answersBox.hidden = second.hidden = true;
      say(
        'This browser cannot run this controller’s motors',
        'Firefox does not support vibration from a web page. Try Chrome or Edge with a USB cable. Some controllers have no motors at all.',
      );
      act('Show me how it works', () => void demo(), false);
    }
  }
  async function demo() {
    run++;
    const mine = run;
    step.hidden = second.hidden = false;
    step.textContent = 'Demonstration. Nothing will vibrate';
    from('Demonstration', 'Nothing will vibrate');
    act('Stop', stopDemo, false);
    second.hidden = true;
    for (const [t, m, s] of [
      ['First, the low, heavy motor', 'strong', 1],
      ['Then the high, light motor', 'weak', 1],
      ['Last, both together in four steps', 'both', 0.25],
      ['Last, both together in four steps', 'both', 0.5],
      ['Last, both together in four steps', 'both', 0.75],
      ['Last, both together in four steps', 'both', 1],
    ] as const) {
      say(t, m === 'both' ? `At ${s * 100}% strength.` : 'With a real controller, you say where you feel it.');
      light(m, s);
      if ((await pulse(null)) !== 'done') return;
      await wait(250);
      if (mine !== run) return;
    }
    stopDemo();
  }
  function stopDemo() {
    quiet();
    step.hidden = true;
    const p = pad();
    if (p) {
      connected(p);
      return;
    }
    from('Waiting for input', 'No motor has run yet');
    say('Connect by USB or Bluetooth, then press any button', 'A USB cable is the most reliable for vibration.');
    act('Show me how it works', () => void demo(), false);
  }

  action.addEventListener('click', () => onAction());
  second.addEventListener('click', () => {
    quiet();
    ready();
    say('Test stopped', 'Start again when you are ready.');
  });
  act('Show me how it works', () => void demo(), false);
  // Never leave a motor running on a page nobody is looking at.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && index !== null) {
      quiet();
      if (step.hidden === false) {
        ready();
        say('Test stopped', 'It stops when you leave the page. Start again when you are ready.');
      }
    }
  });
  addEventListener('pagehide', quiet);

  if (typeof navigator.getGamepads !== 'function') {
    say('This browser cannot read controllers', 'Open this page in a current version of Chrome or Edge.');
    return;
  }
  const poll = () => {
    const g = navigator.getGamepads();
    watch.read(g);
    // The Stop button is there only while a test runs, and a second controller cannot join that test.
    const other = index !== null && second.hidden ? watch.other(index) : undefined;
    if (index === null || other) {
      const found = other ?? watch.first();
      if (found) connected(found as Rumbling);
    } else if (!g[index]?.connected) {
      index = null;
      watch.lost();
      keepAwake(false);
      quiet();
      step.hidden = answersBox.hidden = second.hidden = true;
      root.dataset['state'] = 'waiting';
      from('Disconnected', 'No controller to run');
      say(
        'Controller disconnected',
        `Reconnect it and press any button to continue.${watch.others ? ' To use another connected controller, press a button on that one.' : ''}`,
      );
      act('Show me how it works', () => void demo(), false);
    }
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
}
document.querySelectorAll<HTMLElement>('[data-vibration]').forEach(mount);
