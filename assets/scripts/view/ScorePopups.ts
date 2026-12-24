import { pointsGained } from './Texts';

const { ccclass, property } = cc._decorator;

const RISE = 110;
const RISE_TIME = 0.85;
const POP_TIME = 0.18;
const MIN_SCALE = 0.85;
const MAX_SCALE = 1.5;
/** A burn worth this many points gets a popup of the largest size. */
const POINTS_FOR_MAX_SCALE = 100;

/** The points of a burn, floating up from the place where it happened. */
@ccclass
export class ScorePopups extends cc.Component {
  @property({ type: cc.Prefab, tooltip: 'One popup: a node with a label on it' })
  private popupPrefab: cc.Prefab | null = null;

  private pool: cc.NodePool | null = null;

  /** @param worldPoint where the points were earned, in world coordinates */
  public show(points: number, worldPoint: cc.Vec2): void {
    if (points <= 0) {
      return;
    }
    if (this.popupPrefab === null) {
      throw new Error('ScorePopups: the popup prefab is not set in the scene');
    }
    if (this.pool === null) {
      this.pool = new cc.NodePool();
    }
    const pool = this.pool;
    const popup = pool.get() ?? cc.instantiate(this.popupPrefab);
    const label = popup.getComponent(cc.Label);
    if (label === null) {
      throw new Error('ScorePopups: the popup prefab has no label on its root node');
    }
    label.string = pointsGained(points);

    // The more a burn is worth, the larger its popup.
    const share = Math.min(1, points / POINTS_FOR_MAX_SCALE);
    const scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * share;
    const local = this.node.convertToNodeSpaceAR(worldPoint);
    popup.setPosition(local.x, local.y);
    popup.opacity = 255;
    popup.scale = scale / 2;
    popup.parent = this.node;
    cc.tween(popup)
      .parallel(
        cc.tween().to(POP_TIME, { scale }, { easing: 'backOut' }),
        cc.tween().by(RISE_TIME, { y: RISE }, { easing: 'quadOut' }),
        cc
          .tween()
          .delay(RISE_TIME * 0.6)
          .to(RISE_TIME * 0.4, { opacity: 0 }),
      )
      .call(() => pool.put(popup))
      .start();
  }

  protected onDestroy(): void {
    if (this.pool !== null) {
      this.pool.clear();
    }
  }
}
