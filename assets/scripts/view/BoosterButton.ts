const { ccclass, property } = cc._decorator;

const SPENT_OPACITY = 130;
const ARMED_COUNT_COLOR = cc.color(255, 226, 92);
const IDLE_COUNT_COLOR = cc.color(255, 255, 255);
const PULSE_SCALE = 1.22;
const PULSE_HALF_TIME = 0.32;
const SHAKE_ANGLE = 6;
const SHAKE_STEP_TIME = 0.05;

/**
 * One booster button: its icon, the number of charges and the "in hand" state. Which booster
 * it stands for is decided by the slot of BoostersView it is plugged into. The press animation
 * and the click itself come from the cc.Button on the same node.
 */
@ccclass
export class BoosterButton extends cc.Component {
  @property(cc.Label)
  private countLabel: cc.Label | null = null;

  @property({ type: cc.Node, tooltip: 'Pulses while the booster is in hand' })
  private icon: cc.Node | null = null;

  private listener: (() => void) | null = null;
  private pulse: cc.Tween | null = null;
  private shaking: cc.Tween | null = null;

  public onTap(listener: () => void): void {
    this.listener = listener;
  }

  public showCharges(charges: number): void {
    this.label().string = String(charges);
    this.node.opacity = charges > 0 ? 255 : SPENT_OPACITY;
  }

  /** Shows whether the player is holding this booster. */
  public setArmed(armed: boolean): void {
    const icon = this.iconNode();
    if (this.pulse !== null) {
      this.pulse.stop();
      this.pulse = null;
    }
    icon.scale = 1;
    this.label().node.color = armed ? ARMED_COUNT_COLOR : IDLE_COUNT_COLOR;
    if (armed) {
      this.pulse = cc
        .tween(icon)
        .repeatForever(
          cc
            .tween()
            .to(PULSE_HALF_TIME, { scale: PULSE_SCALE }, { easing: 'sineInOut' })
            .to(PULSE_HALF_TIME, { scale: 1 }, { easing: 'sineInOut' }),
        )
        .start();
    }
  }

  /** Wobbles: the booster cannot be taken. */
  public shake(): void {
    if (this.shaking !== null) {
      this.shaking.stop();
    }
    this.node.angle = 0;
    this.shaking = cc
      .tween(this.node)
      .to(SHAKE_STEP_TIME, { angle: SHAKE_ANGLE })
      .to(SHAKE_STEP_TIME * 2, { angle: -SHAKE_ANGLE })
      .to(SHAKE_STEP_TIME, { angle: 0 })
      .start();
  }

  protected onLoad(): void {
    this.node.on('click', this.onClick, this);
  }

  protected onDestroy(): void {
    this.node.off('click', this.onClick, this);
  }

  private onClick(): void {
    this.listener?.();
  }

  private label(): cc.Label {
    if (this.countLabel === null) {
      throw new Error('BoosterButton: the label of the charges is not set in the scene');
    }
    return this.countLabel;
  }

  private iconNode(): cc.Node {
    if (this.icon === null) {
      throw new Error('BoosterButton: the icon is not set in the scene');
    }
    return this.icon;
  }
}
