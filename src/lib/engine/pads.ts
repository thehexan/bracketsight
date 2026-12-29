type Pad = { index: number; connected: boolean; buttons: readonly { pressed: boolean }[] };

/**
 * Decides which controller a page listens to. A press counts only at the moment
 * a button goes down, so a stuck button cannot take over again and again.
 */
export class PadWatch<P extends Pad = Pad> {
  private pads: P[] = [];
  private held = new Map<number, boolean[]>();
  private fresh = new Map<number, number[]>();
  /** Still connected when the chosen controller was unplugged. They wait for a press. */
  private waiting = new Set<number>();

  /** Call once for every frame. */
  read(pads: readonly (P | null)[]) {
    this.pads = pads.filter((p): p is P => !!p?.connected);
    const before = this.held;
    this.held = new Map();
    this.fresh = new Map();
    for (const { index, buttons } of this.pads) {
      const was = before.get(index) ?? [];
      const down = buttons.map((b) => b.pressed);
      this.held.set(index, down);
      this.fresh.set(
        index,
        down.flatMap((d, i) => (d && !was[i] ? [i] : [])),
      );
    }
    for (const i of this.waiting) if (!this.held.has(i)) this.waiting.delete(i);
  }
  /** Buttons that went down in this frame. */
  pressed(index: number): number[] {
    return this.fresh.get(index) ?? [];
  }
  /** The controller to begin with. */
  first(): P | undefined {
    return (
      this.pads.find((p) => this.pressed(p.index).length) ??
      this.pads.find((p) => !this.waiting.has(p.index) && p.buttons.some((b) => b.pressed)) ??
      this.pads.find((p) => !this.waiting.has(p.index))
    );
  }
  /** Another controller on which somebody has just pressed a button. */
  other(chosen: number): P | undefined {
    return this.pads.find((p) => p.index !== chosen && this.pressed(p.index).length);
  }
  /** The chosen controller was unplugged. Without this, the next one would take its place without a word. */
  lost() {
    this.waiting = new Set(this.pads.map((p) => p.index));
  }
  get others() {
    return this.pads.length;
  }
}
