import { GameConfig, validateGameConfig } from '../core/GameConfig';

/**
 * What the page address can ask of the game.
 *
 *   ?seed=42                      the very same game every time: a bug report becomes a link
 *   ?cols=4&rows=4&colors=5       another level; a tight one like this shows the reshuffle
 *   ?moves=5&target=100&shuffles=0
 */

/** Level numbers that can be set in the address, and the field of the config each one sets. */
const LEVEL_PARAMETERS: ReadonlyArray<
  [string, 'cols' | 'rows' | 'colors' | 'moves' | 'targetScore' | 'maxShuffles']
> = [
  ['cols', 'cols'],
  ['rows', 'rows'],
  ['colors', 'colors'],
  ['moves', 'moves'],
  ['target', 'targetScore'],
  ['shuffles', 'maxShuffles'],
];

/** What the screen can show, whatever the rules allow. */
export interface LevelLimits {
  /** Number of tile colors there is art for. */
  readonly maxColors: number;
  /** Longest side of the board, in cells, that is still worth drawing. */
  readonly maxSide: number;
}

/** The whole number given for the parameter, or null when it is absent or not a number. */
function numberFromQuery(query: string, name: string): number | null {
  const digits = new RegExp(`[?&]${name}=(-?\\d+)(?:&|$)`).exec(query)?.[1];
  if (digits === undefined) {
    return null;
  }
  const value = Number(digits);
  return Number.isSafeInteger(value) ? value : null;
}

/** The seed of the game, or null when the address has no usable one. */
export function seedFromQuery(query: string): number | null {
  return numberFromQuery(query, 'seed');
}

/**
 * The level to play: `base` with the numbers from the address applied. An address that asks for
 * a level the rules or the screen cannot handle is ignored as a whole.
 */
export function levelFromQuery(query: string, base: GameConfig, limits: LevelLimits): GameConfig {
  const level = { ...base };
  for (const [name, field] of LEVEL_PARAMETERS) {
    const value = numberFromQuery(query, name);
    if (value !== null) {
      level[field] = value;
    }
  }
  const drawable =
    level.colors <= limits.maxColors &&
    level.cols <= limits.maxSide &&
    level.rows <= limits.maxSide;
  return drawable && validateGameConfig(level).length === 0 ? level : base;
}
