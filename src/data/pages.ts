export type Page = {
  path: string;
  name: string;
  title: string;
  description: string;
  kind: 'tool' | 'trust' | 'utility';
  /** Change this only when the content of the page really changes. */
  updated: string;
};
const d = '2026-12-27';
export const pages = [
  {
    path: '/',
    name: 'Home',
    kind: 'tool',
    updated: d,
    title: 'Gamepad and Controller Tester | BracketSight Controller Lab',
    description:
      'Free gamepad tester for PlayStation, Xbox and other controllers. Check sticks, buttons and triggers in your browser and get a plain answer in about two minutes.',
  },
  {
    path: '/stick-drift-test/',
    name: 'Stick drift test',
    kind: 'tool',
    updated: d,
    title: 'Stick Drift Test: Check Your Controller | BracketSight',
    description:
      'Check a controller for stick drift in 3 seconds, then confirm it in eight directions. Works in the browser, with no download or account.',
  },
  {
    path: '/fix-stick-drift/',
    name: 'Fix stick drift',
    kind: 'tool',
    updated: d,
    title: 'How to Fix Stick Drift: Find the Right Repair | BracketSight',
    description:
      'Answer five questions to get one recommended fix for stick drift: clean it, use the warranty, replace the stick or leave it alone. Compare the costs too.',
  },
  {
    path: '/controller-vibration-test/',
    name: 'Vibration test',
    kind: 'tool',
    updated: d,
    title: 'Controller Vibration Test | BracketSight',
    description:
      'Run each rumble motor in your controller on its own, find out which one has failed, and check that the strength rises. Free, in Chrome, Edge and Safari.',
  },
  {
    path: '/xbox-controller-test/',
    name: 'Xbox controller test',
    kind: 'tool',
    updated: d,
    title: 'Xbox Controller Tester: Sticks and Buttons | BracketSight',
    description:
      'Test an Xbox controller in your browser: both sticks, every button and the full travel of each trigger. See what Microsoft’s recalibration tool can and cannot fix.',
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
    updated: d,
    title: 'How We Test Controllers | BracketSight',
    description:
      'What each stick measurement means, the thresholds behind each result, where those thresholds come from, and what a browser cannot measure.',
  },
  {
    path: '/contact/',
    name: 'Contact',
    kind: 'trust',
    updated: d,
    title: 'Contact | BracketSight',
    description:
      'How to reach BracketSight by email about a wrong reading, an unsupported controller, a privacy request or an accessibility problem.',
  },
  {
    path: '/privacy-policy/',
    name: 'Privacy policy',
    kind: 'trust',
    updated: d,
    title: 'Privacy Policy | BracketSight',
    description:
      'What stays in your browser, what our hosting provider processes, how long information is kept, and how to make a privacy request.',
  },
  {
    path: '/cookie-policy/',
    name: 'Cookie policy',
    kind: 'trust',
    updated: d,
    title: 'Cookie Policy | BracketSight',
    description:
      'Every item BracketSight stores on your device, what it is for, how long it lasts, and how to remove it.',
  },
  {
    path: '/terms/',
    name: 'Terms',
    kind: 'trust',
    updated: d,
    title: 'Terms of Use | BracketSight',
    description:
      'The terms for using BracketSight: acceptable use, no warranty, limits of liability, ownership, changes and governing law.',
  },
  {
    path: '/disclaimer/',
    name: 'Disclaimer',
    kind: 'trust',
    updated: d,
    title: 'Disclaimer | BracketSight',
    description:
      'What BracketSight’s readings can and cannot prove, the risks of calibration, warranty limits, and our independence from console makers.',
  },
  {
    path: '/affiliate-disclosure/',
    name: 'Affiliate disclosure',
    kind: 'trust',
    updated: d,
    title: 'Affiliate Disclosure | BracketSight',
    description:
      'Whether BracketSight earns commission from links, how such links will be marked, and what they will never change about a test result.',
  },
  {
    path: '/accessibility/',
    name: 'Accessibility',
    kind: 'trust',
    updated: d,
    title: 'Accessibility | BracketSight',
    description:
      'What BracketSight supports for keyboard, screen reader and low-vision visitors, the problems we know about, and how to report another.',
  },
  {
    path: '/licenses/',
    name: 'Licenses',
    kind: 'trust',
    updated: d,
    title: 'Licenses | BracketSight',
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

/** Each tool page has its own picture for links in chats and social posts. `scripts/make-images.mjs` draws them. */
export const shareImage = (path: string) => (path === '/' ? '/og.png' : `/og${path.replace(/\/$/, '')}.png`);
