const SHAKE_STEPS = 6;
const SHAKE_STEP_TIME = 0.04;

/** Jolts a node: a few quick moves that die out, ending exactly where the node stood. */
export class NodeShaker {
  /** Remembered once: a shake may interrupt another one, when the node is away from its place. */
  private readonly home: cc.Vec2;

  constructor(private readonly target: cc.Node) {
    this.home = target.getPosition();
  }

  /** @param strength how far the first jolt may throw the node along each axis */
  public shake(strength: number): void {
    const { home, target } = this;
    cc.Tween.stopAllByTarget(target);
    let jolts = cc.tween(target);
    for (let i = 0; i < SHAKE_STEPS; i++) {
      const reach = strength * (1 - i / SHAKE_STEPS);
      jolts = jolts.to(SHAKE_STEP_TIME, {
        x: home.x + (Math.random() * 2 - 1) * reach,
        y: home.y + (Math.random() * 2 - 1) * reach,
      });
    }
    jolts.to(SHAKE_STEP_TIME, { x: home.x, y: home.y }).start();
  }
}
