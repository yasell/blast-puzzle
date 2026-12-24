import { coverPlacement } from './CoverFit';

const { ccclass } = cc._decorator;

/**
 * Keeps the background picture covering the whole window.
 *
 * The scene is laid out for a 1080 x 1920 portrait screen and is always shown whole, so a wider
 * or a taller window shows what is around it: more of the background. The node is placed in
 * the scene as in the mockup; this component moves and scales it only when that placement would
 * leave a part of the window bare.
 */
@ccclass
export class BackgroundCover extends cc.Component {
  private designedX = 0;

  protected onLoad(): void {
    this.designedX = this.node.x;
  }

  protected onEnable(): void {
    cc.view.on('canvas-resize', this.fit, this);
    this.fit();
  }

  protected onDisable(): void {
    cc.view.off('canvas-resize', this.fit, this);
  }

  private fit(): void {
    // The canvas fills the window; the view scale turns its pixels into units of the scene.
    const visible = {
      width: cc.game.canvas.width / cc.view.getScaleX(),
      height: cc.game.canvas.height / cc.view.getScaleY(),
    };
    const placement = coverPlacement(this.node.getContentSize(), visible, this.designedX);
    this.node.scale = placement.scale;
    this.node.x = placement.x;
  }
}
