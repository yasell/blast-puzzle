import { IResultView } from '../app/IResultView';
import { GameSnapshot } from '../core/GameState';
import { resultDetails, resultTitle } from './Texts';

const { ccclass, property } = cc._decorator;

const POP_START_SCALE = 0.7;
const POP_TIME = 0.3;

/**
 * The end screen: says how the game ended and offers another one. While it is shown, its
 * window covers the game and takes all the input.
 */
@ccclass
export class ResultView extends cc.Component implements IResultView {
  @property({ type: cc.Node, tooltip: 'Everything that appears with the result; hidden otherwise' })
  private window: cc.Node | null = null;

  @property({ type: cc.Node, tooltip: 'Pops up when the window opens' })
  private panel: cc.Node | null = null;

  @property(cc.Label)
  private titleLabel: cc.Label | null = null;

  @property(cc.Label)
  private detailsLabel: cc.Label | null = null;

  @property({
    type: cc.Node,
    tooltip: 'The node of the "play again" button; it carries a cc.Button',
  })
  private restartButton: cc.Node | null = null;

  private listener: (() => void) | null = null;

  public show(result: GameSnapshot): void {
    const { window, panel, titleLabel, detailsLabel } = this.parts();
    titleLabel.string = resultTitle(result);
    detailsLabel.string = resultDetails(result);
    window.active = true;
    cc.Tween.stopAllByTarget(panel);
    panel.scale = POP_START_SCALE;
    cc.tween(panel).to(POP_TIME, { scale: 1 }, { easing: 'backOut' }).start();
  }

  public hide(): void {
    this.parts().window.active = false;
  }

  public onRestart(listener: () => void): void {
    this.listener = listener;
  }

  protected onLoad(): void {
    const { window, restartButton } = this.parts();
    window.active = false;
    restartButton.on('click', this.onRestartClick, this);
  }

  private onRestartClick(): void {
    this.listener?.();
  }

  private parts(): {
    window: cc.Node;
    panel: cc.Node;
    titleLabel: cc.Label;
    detailsLabel: cc.Label;
    restartButton: cc.Node;
  } {
    const { window, panel, titleLabel, detailsLabel, restartButton } = this;
    if (
      window === null ||
      panel === null ||
      titleLabel === null ||
      detailsLabel === null ||
      restartButton === null
    ) {
      throw new Error('ResultView: a part of the end screen is not set in the scene');
    }
    return { window, panel, titleLabel, detailsLabel, restartButton };
  }
}
