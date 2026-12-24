const { ccclass, property } = cc._decorator;

const FADE_IN_TIME = 0.15;
const FADE_OUT_TIME = 0.3;
const START_SCALE = 0.9;

/** A short message that appears over the game and goes away by itself. It takes no input. */
@ccclass
export class Toast extends cc.Component {
  @property(cc.Label)
  private label: cc.Label | null = null;

  @property({ tooltip: 'How long a message stays fully visible, in seconds' })
  private holdTime = 1.6;

  public show(text: string): void {
    if (this.label === null) {
      throw new Error('Toast: the label is not set in the scene');
    }
    this.label.string = text;
    cc.Tween.stopAllByTarget(this.node);
    this.node.opacity = 0;
    this.node.scale = START_SCALE;
    cc.tween(this.node)
      .to(FADE_IN_TIME, { opacity: 255, scale: 1 }, { easing: 'backOut' })
      .delay(this.holdTime)
      .to(FADE_OUT_TIME, { opacity: 0 })
      .start();
  }

  protected onLoad(): void {
    // Visible in the editor, so it can be laid out; hidden in the game until it has something to say.
    this.node.opacity = 0;
  }
}
