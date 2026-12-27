import { distance, format, tickPath, toDial, tracePath, type Point } from '../../lib/view/dial.ts';
import { setText } from '../../lib/view/dom.ts';

const TRACE_LENGTH = 260;

/** One stick on the drawing, with its numbers. It remembers its own trace. */
export function stickView(root: Element, readout: Element) {
  const $ = <T extends Element>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const cap = $<SVGGElement>('cap');
  const dot = $<SVGCircleElement>('dot');
  const trace = $<SVGPathElement>('trace');
  const reached = $<SVGPathElement>('reached');
  const target = $<SVGCircleElement>('target');
  const [outDistance, outX, outY] = ['distance', 'x', 'y'].map((n) => readout.querySelector(`[data-${n}]`)!);
  let points: Point[] = [];
  let drawn = '';
  return {
    clear() {
      points = [];
      drawn = '';
      trace.setAttribute('d', '');
    },
    draw(p: Point) {
      const q = toDial(p);
      const key = `${q.x} ${q.y}`;
      if (key === drawn) return;
      drawn = key;
      cap.setAttribute('transform', `translate(${key})`);
      dot.setAttribute('cx', String(q.x));
      dot.setAttribute('cy', String(q.y));
      trace.setAttribute('d', tracePath(points));
      setText(outDistance!, format(distance(p)));
      setText(outX!, format(p.x));
      setText(outY!, format(p.y));
    },
    follow(p: Point) {
      const last = points.at(-1);
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.004) {
        points.push(p);
        if (points.length > TRACE_LENGTH) points.shift();
      }
      this.draw(p);
    },
    aim(p: Point | null) {
      target.toggleAttribute('hidden', !p);
      if (p) {
        target.setAttribute('cx', String(p.x * 72));
        target.setAttribute('cy', String(p.y * 72));
      }
    },
    reach(sectors: number[]) {
      reached.setAttribute('d', sectors.map((r, i) => (r ? tickPath(i) : '')).join(''));
    },
  };
}

export type StickView = ReturnType<typeof stickView>;
