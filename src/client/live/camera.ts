import { view, type Box, type Layout } from '../../lib/view/dial.ts';

/** The drawing moves in on one stick while that stick is tested, then back out. */
export function createCamera(drawing: SVGSVGElement, layout: Layout, calm: MediaQueryList) {
  let box: Box = view(null, layout);
  let goal: Box = box;
  const frame = (b: Box) => {
    box = b;
    drawing.setAttribute('viewBox', b.map((v) => v.toFixed(1)).join(' '));
  };
  return {
    look(stick: 0 | 1 | null) {
      goal = view(stick, layout);
      if (calm.matches) frame(goal);
    },
    /** Call once a frame. Does nothing when the drawing is already in place. */
    glide() {
      if (box === goal) return;
      const next = box.map((v, i) => v + (goal[i]! - v) * 0.16) as Box;
      frame(next.every((v, i) => Math.abs(v - goal[i]!) < 0.5) ? goal : next);
    },
  };
}
