import { indexable } from '../data/pages.ts';
const list = (kind: string) =>
  indexable
    .filter((p) => p.kind === kind)
    .map((p) => `- [${p.name}](https://bracketsight.com${p.path}): ${p.description}`)
    .join('\n');
export const GET = () =>
  new Response(
    `# BracketSight Controller Lab\n\n> A free browser tool that shows what a game controller is reporting: sticks, buttons, triggers and vibration. Readings stay in the browser.\n\n## Tools\n\n${list('tool')}\n\n## Repair guides\n\n${list('guide')}\n\n## About this site\n\n${list('trust')}\n`,
  );
