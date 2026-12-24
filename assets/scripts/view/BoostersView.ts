import { BoosterTapListener, IBoostersView } from '../app/IBoostersView';
import { BoosterKind } from '../core/actions/GameAction';
import { BoosterButton } from './BoosterButton';

const { ccclass, property } = cc._decorator;

/** The row of booster buttons under the board. */
@ccclass
export class BoostersView extends cc.Component implements IBoostersView {
  @property(BoosterButton)
  private bomb: BoosterButton | null = null;

  @property(BoosterButton)
  private teleport: BoosterButton | null = null;

  private listener: BoosterTapListener | null = null;

  public showCharges(charges: Readonly<Record<BoosterKind, number>>): void {
    this.forEachButton((button, kind) => button.showCharges(charges[kind]));
  }

  public showArmed(armed: BoosterKind | null): void {
    this.forEachButton((button, kind) => button.setArmed(kind === armed));
  }

  public refuse(kind: BoosterKind): void {
    this.buttons()[kind].shake();
  }

  public onBoosterTap(listener: BoosterTapListener): void {
    this.listener = listener;
  }

  protected onLoad(): void {
    this.forEachButton((button, kind) => button.onTap(() => this.listener?.(kind)));
  }

  private forEachButton(visit: (button: BoosterButton, kind: BoosterKind) => void): void {
    const buttons = this.buttons();
    (Object.keys(buttons) as BoosterKind[]).forEach((kind) => visit(buttons[kind], kind));
  }

  /** A new kind of booster does not compile until it has a button here. */
  private buttons(): Record<BoosterKind, BoosterButton> {
    if (this.bomb === null || this.teleport === null) {
      throw new Error('BoostersView: a booster button is not set in the scene');
    }
    return { bomb: this.bomb, teleport: this.teleport };
  }
}
