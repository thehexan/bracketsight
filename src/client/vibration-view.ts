import { button, el, link } from '../lib/view/dom.ts';
import {
  PULSE_MS,
  STEPS,
  effect,
  judge,
  type Answers,
  type Effect,
  type Felt,
  type Motor,
} from '../lib/engine/vibration.ts';

type Actuator = { playEffect(type: 'dual-rumble', params: Effect): Promise<string>; reset?(): Promise<string> };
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
  const pad = () => (index === null ? null : (navigator.getGamepads()[index] as Rumbling | null));
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** Lights the drawing. Which handle holds which motor is not in the standard, so both light up. */
  const light = (on: Motor | 'both' | null, strength = 1) => {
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
  async function pulse(motor: Motor | 'both', strength: number, real: boolean): Promise<'done' | 'stopped' | 'failed'> {
    const mine = run;
    light(motor, strength);
    if (real) {
      let answer: string | undefined;
      try {
        answer = await pad()?.vibrationActuator?.playEffect('dual-rumble', effect(motor, strength));
      } catch {
        /* reported below */
      }
      if (mine === run && answer === undefined) return 'failed';
    } else await wait(PULSE_MS);
    if (mine !== run) return 'stopped';
    light(null);
    return 'done';
  }
  function ask(text: string, more: string, options: [string, () => void][]) {
    say(text, more);
    answersBox.replaceChildren(...options.map(([t, f]) => button(t, f)));
    answersBox.hidden = false;
  }
  const label = (n: number, t: string) => {
    step.hidden = false;
    step.textContent = `Step ${n} of 3: ${t}`;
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
    const end = await pulse(motor, 1, true);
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
      const end = await pulse('both', s, true);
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
          finish();
        },
      ],
      [
        'No',
        () => {
          answers.steps = 'no';
          finish();
        },
      ],
    ]);
  }
  function finish() {
    quiet();
    step.hidden = answersBox.hidden = second.hidden = true;
    const f = judge(answers);
    const box = el('div', '', `finding ${f.tone}`);
    box.append(el('h3', f.title), el('p', f.advice));
    results.replaceChildren(el('h2', 'Vibration result'), box);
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
    answers = {};
    results.hidden = true;
    void feel('strong');
  }
  function ready() {
    step.hidden = answersBox.hidden = second.hidden = true;
    root.dataset['state'] = 'ready';
    say('Controller connected', 'The test runs three short steps. You can stop at any time.');
    act('Start the vibration test', begin);
  }
  function connected(p: Rumbling) {
    index = p.index;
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
      act('Show me how it works', () => void demo());
    }
  }
  async function demo() {
    run++;
    const mine = run;
    step.hidden = second.hidden = false;
    step.textContent = 'Demonstration. Nothing will vibrate';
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
      if ((await pulse(m, s, false)) !== 'done') return;
      await wait(250);
      if (mine !== run) return;
    }
    stopDemo();
  }
  function stopDemo() {
    quiet();
    step.hidden = true;
    say('Connect your controller and press any button', 'A USB cable is the most reliable.');
    act('Show me how it works', () => void demo());
  }

  action.addEventListener('click', () => onAction());
  second.addEventListener('click', () => {
    quiet();
    ready();
    say('Test stopped', 'Start again when you are ready.');
  });
  act('Show me how it works', () => void demo());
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
    if (index === null) {
      const found = g.find((p) => p?.connected);
      if (found) connected(found as Rumbling);
    } else if (!g[index]?.connected) {
      index = null;
      quiet();
      step.hidden = answersBox.hidden = second.hidden = true;
      root.dataset['state'] = 'waiting';
      say('Controller disconnected', 'Reconnect it and press any button to continue.');
      act('Show me how it works', () => void demo());
    }
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
}
document.querySelectorAll<HTMLElement>('[data-vibration]').forEach(mount);
