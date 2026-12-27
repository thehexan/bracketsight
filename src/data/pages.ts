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
const d = '2026-12-28';
const first = '2026-12-27';
export const pages = [
  {
    path: '/',
    name: 'Home',
    kind: 'tool',
    updated: d,
    title: 'Gamepad Tester Online – Check Your Controller | BracketSight',
    description:
      'Test a gamepad or controller online: sticks, triggers, buttons and D-pad, live in your browser. Take a 3-second check or a guided test, then save the result.',
  },
  {
    path: '/stick-drift-test/',
    name: 'Stick drift test',
    kind: 'tool',
    updated: d,
    title: 'Stick Drift Test – Check Both Analog Sticks | BracketSight',
    description:
      'Measure how far each stick rests from center after you let go. Repeat the test after a repair and compare the readings. Free, with no download.',
  },
  {
    path: '/fix-stick-drift/',
    name: 'Fix stick drift',
    kind: 'tool',
    updated: d,
    title: 'How to Fix Stick Drift – Test Before You Repair | BracketSight',
    description:
      'Answer five questions to get one next step for stick drift: clean, claim the warranty, replace the stick or leave it alone. Then compare the costs.',
  },
  {
    path: '/controller-button-test/',
    name: 'Button test',
    kind: 'tool',
    updated: d,
    title: 'Controller Button Test – Catch a Bumper That Skips | BracketSight',
    description:
      'For a button or bumper that works only sometimes. Ten paced taps and one long hold, then every press your browser saw next to every press it asked for.',
  },
  {
    path: '/controller-vibration-test/',
    name: 'Vibration test',
    kind: 'tool',
    updated: d,
    title: 'Controller Vibration Test – Check Gamepad Rumble | BracketSight',
    description:
      'Run each rumble motor on its own, low and high frequency, and find out which one has failed. See which browsers can do it and what to try if it stays silent.',
  },
  {
    path: '/ps5-controller-test/',
    name: 'PS5 controller test',
    kind: 'tool',
    updated: d,
    title: 'PS5 Controller Tester – Check DualSense Inputs | BracketSight',
    description:
      'Check the sticks, face buttons, L2 and R2 of a DualSense with a test that only reads. Includes help for a PS5 controller that does not connect to a PC.',
  },
  {
    path: '/xbox-controller-test/',
    name: 'Xbox controller test',
    kind: 'tool',
    updated: d,
    title: 'Xbox Controller Tester – Buttons, Sticks, Triggers | BracketSight',
    description:
      'Test an Xbox controller on your PC. Check A, B, X, Y, the bumpers, both sticks and the full travel of LT and RT, with nothing to install.',
  },
  {
    path: '/used-controller-test/',
    name: 'Used controller check',
    kind: 'tool',
    updated: d,
    title: 'Used Controller Test – Check It Before You Buy | BracketSight',
    description:
      'Test the sticks, triggers and buttons of a second-hand controller, tick off what a browser cannot see, and keep dated notes to show the seller.',
  },
  {
    path: '/fix-stick-drift/ps5/',
    name: 'PS5 stick drift',
    kind: 'guide',
    parent: '/fix-stick-drift/',
    updated: d,
    title: 'How to Fix Stick Drift on a PS5 Controller | BracketSight',
    description:
      'Find out whether your DualSense drifts in one game or in all of them, follow PlayStation’s reset steps, and compare the same stick before and after.',
  },
  {
    path: '/fix-stick-drift/xbox/',
    name: 'Xbox stick drift',
    kind: 'guide',
    parent: '/fix-stick-drift/',
    updated: d,
    title: 'How to Fix Stick Drift on an Xbox Controller | BracketSight',
    description:
      'See when the recalibration tool in Xbox Accessories can help, when a stick is worn, and what replacing one involves. Measure before and after.',
  },
  {
    path: '/about/',
    name: 'About',
    kind: 'trust',
    updated: first,
    title: 'About BracketSight Controller Lab',
    description:
      'Who created and operates BracketSight Controller Lab, what it can and cannot tell you, how it plans to earn money, and whose open-source work it uses.',
  },
  {
    path: '/how-we-test/',
    name: 'How we test',
    kind: 'trust',
    updated: d,
    title: 'How We Measure Stick Drift and Controller Inputs | BracketSight',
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
      'How to reach BracketSight by email about a wrong reading, an unsupported controller, a privacy request or an accessibility problem.',
  },
  {
    path: '/privacy-policy/',
    name: 'Privacy policy',
    kind: 'trust',
    updated: first,
    title: 'BracketSight Privacy Policy',
    description:
      'What stays in your browser, what our hosting provider processes, how long information is kept, and how to make a privacy request.',
  },
  {
    path: '/cookie-policy/',
    name: 'Cookie policy',
    kind: 'trust',
    updated: first,
    title: 'BracketSight Cookie Policy',
    description:
      'Every item BracketSight stores on your device, what it is for, how long it lasts, and how to remove it.',
  },
  {
    path: '/terms/',
    name: 'Terms',
    kind: 'trust',
    updated: first,
    title: 'BracketSight Terms of Use',
    description:
      'The terms for using BracketSight: acceptable use, no warranty, limits of liability, ownership, changes and governing law.',
  },
  {
    path: '/disclaimer/',
    name: 'Disclaimer',
    kind: 'trust',
    updated: first,
    title: 'Controller Test Limitations and Disclaimer | BracketSight',
    description:
      'What BracketSight’s readings can and cannot prove, the risks of calibration, warranty limits, and our independence from console makers.',
  },
  {
    path: '/affiliate-disclosure/',
    name: 'Affiliate disclosure',
    kind: 'trust',
    updated: first,
    title: 'How BracketSight Affiliate Links Work',
    description:
      'Whether BracketSight earns commission from links, how such links will be marked, and what they will never change about a test result.',
  },
  {
    path: '/accessibility/',
    name: 'Accessibility',
    kind: 'trust',
    updated: first,
    title: 'Accessibility at BracketSight',
    description:
      'What BracketSight supports for keyboard, screen reader and low-vision visitors, the problems we know about, and how to report another.',
  },
  {
    path: '/licenses/',
    name: 'Licenses',
    kind: 'trust',
    updated: first,
    title: 'BracketSight Software and Asset Licenses',
    description:
      'License notices for the open-source projects behind BracketSight, including the Red Hat typefaces and the dualshock-tools project.',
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
