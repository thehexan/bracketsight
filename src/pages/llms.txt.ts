import { indexable } from '../data/pages.ts';
const list = (kind: string) =>
  indexable
    .filter((p) => p.kind === kind)
    .map((p) => `- [${p.name}](https://bracketsight.com${p.path}): ${p.description}`)
    .join('\n');
export const GET = () =>
  new Response(
    `# BracketSight Controller Lab\n\n> A free browser tool that shows what a game controller's sticks are reporting.\n\n## Tools\n\n${list('tool')}\n\n## About this site\n\n${list('trust')}\n`,
  );
