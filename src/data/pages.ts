export type Page = {
  path: string;
  name: string;
  title: string;
  description: string;
  kind: 'tool' | 'guide' | 'trust' | 'utility';
  /** The page above this one, for the breadcrumb. Without it, that is the home page. */
  parent?: string;
  /** Change this only when the content of the page really changes. */
  updated: string;
};
const today = '2026-12-29';
const d = '2026-12-28';
const first = '2026-12-27';
export const pages = [
  {
    path: '/',
    name: 'Home',
    kind: 'tool',
    updated: today,
    title: 'Gamepad Tester Online – Check Your Controller | BracketSight',
    description:
      'Test a gamepad or controller online: sticks, triggers, buttons and D-pad, live in your browser. Take a 3-second check or a full guided test.',
  },
  {
    path: '/stick-drift-test/',
    name: 'Stick drift test',
    kind: 'tool',
    updated: today,
    title: 'Stick Drift Test – Check Both Analog Sticks | BracketSight',
    description:
      'Measure how far each stick rests from center after you let go. Repeat the test after a repair and compare the readings. Free, with no download.',
  },
  {
    path: '/fix-stick-drift/',
    name: 'Fix stick drift',
    kind: 'tool',
    updated: today,
    title: 'How to Fix Stick Drift – Test, Then Repair | BracketSight',
    description:
      'Answer five questions to get one next step for stick drift: clean, claim the warranty, replace the stick or leave it alone. Then compare the costs.',
  },
  {
    path: '/controller-button-test/',
    name: 'Button test',
    kind: 'tool',
    updated: today,
    title: 'Controller Button Test – Catch Missed Presses | BracketSight',
    description:
      'For a button or bumper that works only sometimes. Ten paced taps and one long hold, then every press your browser saw next to every press it asked for.',
  },
  {
    path: '/controller-vibration-test/',
    name: 'Vibration test',
    kind: 'tool',
    updated: today,
    title: 'Controller Vibration Test – Check Rumble | BracketSight',
    description:
      'Run each rumble motor on its own, low and high frequency, and find out which one has failed. See which browsers can do it and what to try next.',
  },
  {
    path: '/ps5-controller-test/',
    name: 'PS5 controller test',
    kind: 'tool',
    updated: d,
    title: 'PS5 Controller Tester – Check Your DualSense | BracketSight',
    description:
      'Check the sticks, face buttons, L2 and R2 of a DualSense with a test that only reads. Includes help for a PS5 controller that does not connect to a PC.',
  },
  {
    path: '/xbox-controller-test/',
    name: 'Xbox controller test',
    kind: 'tool',
    updated: d,
    title: 'Xbox Controller Tester – Sticks and Triggers | BracketSight',
    description:
      'Test an Xbox controller on your PC. Check A, B, X, Y, the bumpers, both sticks and the full travel of LT and RT, with no app and nothing to install.',
  },
  {
    path: '/used-controller-test/',
    name: 'Used controller check',
    kind: 'tool',
    updated: today,
    title: 'Used Controller Test – Check Before You Buy | BracketSight',
    description:
      'Test the sticks, triggers and buttons of a second-hand controller, tick off what a browser cannot see, and keep dated notes to show the seller.',
  },
  {
    path: '/fix-stick-drift/ps5/',
    name: 'PS5 stick drift',
    kind: 'guide',
    parent: '/fix-stick-drift/',
    updated: today,
    title: 'How to Fix Stick Drift on a PS5 Controller | BracketSight',
    description:
      'Find out whether your DualSense drifts in one game or in all of them, follow PlayStation’s reset steps, and compare the same stick before and after.',
  },
  {
    path: '/fix-stick-drift/xbox/',
    name: 'Xbox stick drift',
    kind: 'guide',
    parent: '/fix-stick-drift/',
    updated: today,
    title: 'How to Fix Stick Drift on an Xbox Controller | BracketSight',
    description:
      'See when the recalibration tool in Xbox Accessories can help, when a stick is worn, and what replacing one involves. Measure before and after.',
  },
  {
    path: '/about/',
    name: 'About',
    kind: 'trust',
    updated: d,
    title: 'About BracketSight Controller Lab',
    description:
      'Who created and operates BracketSight Controller Lab, what it can and cannot tell you, how it plans to earn money, and whose open-source work it uses.',
  },
  {
    path: '/how-we-test/',
    name: 'How we test',
    kind: 'trust',
    updated: today,
    title: 'How We Measure Stick Drift and Buttons | BracketSight',
    description:
      'The test sequence, the formulas and the limits behind each result, what a drift percentage means, and what a browser reading cannot tell you.',
  },
  {
    path: '/contact/',
    name: 'Contact',
    kind: 'trust',
    updated: first,
    title: 'Contact BracketSight',
    description:
      'How to reach BracketSight by email about a wrong reading, a controller that does not work here, a privacy request or an accessibility problem.',
  },
  {
    path: '/privacy-policy/',
    name: 'Privacy policy',
    kind: 'trust',
    updated: d,
    title: 'Privacy Policy | BracketSight',
    description:
      'What stays in your browser, what our hosting provider and Google process, how long information is kept, and how to send us a privacy request.',
  },
  {
    path: '/cookie-policy/',
    name: 'Cookie policy',
    kind: 'trust',
    updated: d,
    title: 'Cookie Policy | BracketSight',
    description:
      'Every item that BracketSight and Google’s ad code can store on your device, what it is for, how long it lasts, and how you can remove it again.',
  },
  {
    path: '/terms/',
    name: 'Terms',
    kind: 'trust',
    updated: first,
    title: 'Terms of Use | BracketSight',
    description:
      'The terms for using the BracketSight controller tests: acceptable use, no warranty, limits of liability, ownership, changes and governing law.',
  },
  {
    path: '/disclaimer/',
    name: 'Disclaimer',
    kind: 'trust',
    updated: first,
    title: 'Controller Test Limitations and Disclaimer | BracketSight',
    description:
      'What BracketSight’s readings can and cannot prove, the risks of calibration, warranty limits, and our independence from all the console makers.',
  },
  {
    path: '/affiliate-disclosure/',
    name: 'Affiliate disclosure',
    kind: 'trust',
    updated: first,
    title: 'Affiliate Disclosure | BracketSight',
    description:
      'Whether BracketSight earns a commission from links, how such links would be marked, and what they can never change about your controller test.',
  },
  {
    path: '/accessibility/',
    name: 'Accessibility',
    kind: 'trust',
    updated: first,
    title: 'Accessibility at BracketSight',
    description:
      'What BracketSight supports for keyboard, screen reader and low-vision visitors, the problems we already know about, and how to report another one.',
  },
  {
    path: '/licenses/',
    name: 'Licenses',
    kind: 'trust',
    updated: first,
    title: 'Software and Font Licenses | BracketSight',
    description:
      'License notices for the open-source work behind BracketSight, including the Red Hat typefaces and the dualshock-tools project, in their full text.',
  },
  {
    path: '/report/',
    name: 'Saved tests',
    kind: 'utility',
    updated: d,
    title: 'Saved Tests and Reports | BracketSight',
    description:
      'See the controller tests saved in this browser, compare two of them, or open a result that somebody shared with you.',
  },
  {
    path: '/offline/',
    name: 'Offline',
    kind: 'utility',
    updated: d,
    title: 'You are offline | BracketSight',
    description: 'This page needs a connection the first time it loads.',
  },
  {
    path: '/404/',
    name: 'Page not found',
    kind: 'utility',
    updated: d,
    title: 'Page not found | BracketSight',
    description: 'There is no page at this address.',
  },
] as const satisfies readonly Page[];

export const getPage = (path: string): Page => {
  const p = pages.find((x) => x.path === path);
  if (!p) throw new Error(`No entry in pages.ts for ${path}`);
  return p;
};
export const indexable: Page[] = pages.filter((p) => p.kind !== 'utility');
export const isProduction = process.env.SITE_ENV === 'production';

/** Tools and guides have their own picture for links in chats and social posts. `scripts/make-images.mjs` draws them. */
export const shareImage = ({ path, kind }: Page) =>
  path !== '/' && (kind === 'tool' || kind === 'guide') ? `/og${path.replace(/\/$/, '')}.png` : '/og.png';
