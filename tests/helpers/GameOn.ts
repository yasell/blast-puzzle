import { Game } from '../../assets/scripts/core/Game';
import { DEFAULT_GAME_CONFIG, GameConfig } from '../../assets/scripts/core/GameConfig';
import { createGame } from '../../assets/scripts/core/GameFactory';
import { IRandom } from '../../assets/scripts/core/random/IRandom';
import { layoutOf } from './AsciiBoard';

/** A game on a hand-drawn board. The board size comes from the drawing. */
export function gameOn(rows: string[], random: IRandom, overrides: Partial<GameConfig> = {}): Game {
  const config: GameConfig = {
    ...DEFAULT_GAME_CONFIG,
    cols: rows[0]?.length ?? 0,
    rows: rows.length,
    colors: 4,
    moves: 10,
    targetScore: 1000,
    ...overrides,
  };
  return createGame(config, random, layoutOf(rows));
}
