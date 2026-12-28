import { GameSnapshot, LossReason } from '../core/GameState';

/**
 * Every phrase the game shows that is not laid out in the scene, in one place.
 *
 * The font of the mockup draws capitals only, so the phrases are written in capitals: with
 * another font the screen keeps the look the designer gave it.
 */

const LOSS_TITLES: Record<LossReason, string> = {
  outOfMoves: 'ХОДЫ КОНЧИЛИСЬ',
  noMoves: 'ХОДОВ НЕТ',
};

export function scoreText(score: number, targetScore: number): string {
  return `${score}/${targetScore}`;
}

/** The points of one burn, as they float up from the board. */
export function pointsGained(points: number): string {
  return `+${points}`;
}

/** Headline of the end screen. */
export function resultTitle(result: GameSnapshot): string {
  if (result.lossReason !== null) {
    return LOSS_TITLES[result.lossReason];
  }
  return 'ПОБЕДА!';
}

/** The lines under the headline: the score, and what the result came down to. */
export function resultDetails(result: GameSnapshot): string {
  const score = `ОЧКИ: ${result.score} ИЗ ${result.targetScore}`;
  if (result.lossReason === null) {
    return `${score}\nОСТАЛОСЬ ХОДОВ: ${result.movesLeft}`;
  }
  if (result.lossReason === 'noMoves') {
    // With reshuffles to spare the game ends only when no order of these tiles has a move.
    const reason =
      result.shufflesLeft > 0 ? 'ПЕРЕМЕШИВАНИЕ НЕ ПОМОГЛО' : 'ПЕРЕМЕШИВАНИЯ ЗАКОНЧИЛИСЬ';
    return `${score}\n${reason}`;
  }
  return `${score}\nНЕ ХВАТИЛО: ${result.targetScore - result.score}`;
}

/** Announcement of a reshuffle; `shufflesLeft` is how many more the game allows. */
export function shuffleNotice(shufflesLeft: number): string {
  const rest =
    shufflesLeft > 0 ? `ЕЩЁ ПЕРЕМЕШИВАНИЙ: ${shufflesLeft}` : 'ЭТО ПОСЛЕДНЕЕ ПЕРЕМЕШИВАНИЕ';
  return `ХОДОВ НЕТ — ПЕРЕМЕШИВАЕМ\n${rest}`;
}
