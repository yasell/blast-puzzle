/** The counters of the game and its announcements. */
export interface IHudView {
  showMoves(movesLeft: number): void;

  showScore(score: number, targetScore: number): void;

  /** The board ran out of moves and is being reshuffled; `shufflesLeft` more remain. */
  announceShuffle(shufflesLeft: number): void;
}
