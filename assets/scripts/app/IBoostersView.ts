import { BoosterKind } from '../core/actions/GameAction';

export type BoosterTapListener = (kind: BoosterKind) => void;

/** The booster buttons. */
export interface IBoostersView {
  showCharges(charges: Readonly<Record<BoosterKind, number>>): void;

  /** Highlights the booster the next taps on the board will use; null: none of them. */
  showArmed(kind: BoosterKind | null): void;

  /** Tells the player the booster cannot be taken: it has no charges left. */
  refuse(kind: BoosterKind): void;

  /** Sets who is told when the player taps a booster. */
  onBoosterTap(listener: BoosterTapListener): void;
}
