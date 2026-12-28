import { IHudView } from '../app/IHudView';
import { scoreText, shuffleNotice } from './Texts';
import { Toast } from './Toast';

const { ccclass, property } = cc._decorator;

/** Share of the distance to the real score the counter covers in a second. */
const SCORE_COUNT_SPEED = 8;
const MOVES_POP_SCALE = 1.3;
const MOVES_POP_TIME = 0.2;
const SCORE_POP_SCALE = 1.14;
const SCORE_POP_TIME = 0.16;

/** The counters at the top of the screen and the announcements over the board. */
@ccclass
export class HudView extends cc.Component implements IHudView {
  @property(cc.Label)
  private movesLabel: cc.Label | null = null;

  @property(cc.Label)
  private scoreLabel: cc.Label | null = null;

  @property(Toast)
  private toast: Toast | null = null;

  private moves: number | null = null;
  private score = 0;
  private targetScore = 0;
  /** The score on screen: it runs after the real one instead of jumping to it. */
  private shownScore: number | null = null;

  public showMoves(movesLeft: number): void {
    if (this.movesLabel === null) {
      throw new Error('HudView: the label of the moves is not set in the scene');
    }
    if (movesLeft === this.moves) {
      return;
    }
    const isFirstValue = this.moves === null;
    this.moves = movesLeft;
    this.movesLabel.string = String(movesLeft);
    if (!isFirstValue) {
      const node = this.movesLabel.node;
      cc.Tween.stopAllByTarget(node);
      node.scale = MOVES_POP_SCALE;
      cc.tween(node).to(MOVES_POP_TIME, { scale: 1 }, { easing: 'backOut' }).start();
    }
  }

  public showScore(score: number, targetScore: number): void {
    if (this.shownScore !== null && score > this.score && this.scoreLabel !== null) {
      const node = this.scoreLabel.node;
      cc.Tween.stopAllByTarget(node);
      node.scale = SCORE_POP_SCALE;
      cc.tween(node).to(SCORE_POP_TIME, { scale: 1 }, { easing: 'backOut' }).start();
    }
    // Within a game the score only grows, so a smaller one means that a new game has begun.
    const isNewGame = this.shownScore === null || score < this.score;
    this.score = score;
    this.targetScore = targetScore;
    if (isNewGame) {
      this.shownScore = score; // the first value of a game appears at once
    }
    this.renderScore();
  }

  public announceShuffle(shufflesLeft: number): void {
    if (this.toast === null) {
      throw new Error('HudView: the toast is not set in the scene');
    }
    this.toast.show(shuffleNotice(shufflesLeft));
  }

  protected update(dt: number): void {
    if (this.shownScore === null || this.shownScore === this.score) {
      return;
    }
    const gap = this.score - this.shownScore;
    const step = Math.max(1, Math.round(gap * Math.min(1, dt * SCORE_COUNT_SPEED)));
    this.shownScore += Math.min(step, gap);
    this.renderScore();
  }

  private renderScore(): void {
    if (this.scoreLabel === null) {
      throw new Error('HudView: the label of the score is not set in the scene');
    }
    this.scoreLabel.string = scoreText(this.shownScore ?? this.score, this.targetScore);
  }
}
