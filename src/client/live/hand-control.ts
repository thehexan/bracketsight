import { good, worn } from '../../data/example.ts';
import { R, STICKS, distance, format, type Layout, type Point } from '../../lib/view/dial.ts';
import type { StickView } from './stick-view.ts';

const ARROWS: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

type Options = {
  drawing: SVGSVGElement;
  grips: SVGGElement[];
  views: StickView[];
  layout: Layout;
  calm: MediaQueryList;
  /** True while no real controller and no test is using the drawing. */
  free: () => boolean;
  say: (title: string, detail: string) => void;
};

/**
 * Without a controller, the drawing can be moved by hand or with the arrow
 * keys. Its left stick is worn and does not come back to the center.
 */
export function createHandControl({ drawing, grips, views, layout, calm, free, say }: Options) {
  const rest: [Point, Point] = [{ ...worn }, { ...good }];
  const held: (Point | null)[] = [null, null];
  const now: Point[] = rest.map((p) => ({ ...p }));

  function letGo(i: number) {
    if (!held[i]) return;
    held[i] = null;
    if (!free()) return;
    const d = format(distance(rest[i]!));
    if (i)
      say('This stick came back to the center', `It reads ${d}. The left stick on this simulated controller does not.`);
    else say('That is stick drift', `You let go, but this simulated stick still rests ${d} from center.`);
  }

  grips.forEach((grip, i) => {
    const pull = (e: PointerEvent) => {
      const matrix = drawing.getScreenCTM();
      if (!matrix) return;
      const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
      const x = (at.x - STICKS[layout][i]!.x) / (R * 1.5);
      const y = (at.y - STICKS[layout][i]!.y) / (R * 1.5);
      const far = Math.max(1, Math.hypot(x, y));
      held[i] = { x: x / far, y: y / far };
    };
    grip.addEventListener('pointerdown', (e) => {
      if (!free()) return;
      grip.setPointerCapture(e.pointerId);
      pull(e);
    });
    grip.addEventListener('pointermove', (e) => {
      if (held[i] && grip.hasPointerCapture(e.pointerId)) pull(e);
    });
    for (const end of ['pointerup', 'pointercancel', 'blur']) grip.addEventListener(end, () => letGo(i));
    grip.addEventListener('keydown', (e) => {
      const p = ARROWS[e.key];
      if (!p || !free()) return;
      e.preventDefault();
      held[i] = p;
    });
    grip.addEventListener('keyup', (e) => {
      if (ARROWS[e.key]) letGo(i);
    });
  });

  return {
    /** Where the simulated left stick rests from now on. */
    restLeftAt(p: Point | undefined) {
      rest[0] = { ...(p ?? worn) };
    },
    /** Call once a frame. Moves each stick towards the hand, or back to where it rests. */
    settle() {
      now.forEach((p, i) => {
        const to = held[i] ?? rest[i]!;
        const k = calm.matches ? 1 : 0.32;
        p.x += (to.x - p.x) * k;
        p.y += (to.y - p.y) * k;
        if (distance({ x: to.x - p.x, y: to.y - p.y }) < 0.001) Object.assign(p, to);
        views[i]!.draw(p);
      });
    },
  };
}
