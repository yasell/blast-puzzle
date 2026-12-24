import { SUPER_TILE_KINDS, SuperTileKind } from './board/Tile';

export interface ScoreConfig {
  /** A color group of n tiles is worth n * n * groupMultiplier points. */
  readonly groupMultiplier: number;
  /** Points for every tile destroyed by a blast: a booster or a super tile. */
  readonly blastTilePoints: number;
}

export interface BoostersConfig {
  readonly bomb: { readonly charges: number; readonly radius: number };
  readonly teleport: { readonly charges: number };
}

export interface SuperTileRule {
  /** Smallest group that earns the reward. The task's "larger than N" is N + 1 here. */
  readonly minGroupSize: number;
  /** Kinds to choose from; one is picked at random. */
  readonly kinds: ReadonlyArray<SuperTileKind>;
}

export interface SuperTilesConfig {
  /** Blast radius of the 'radius' super tile. */
  readonly radius: number;
  /** The rule with the largest `minGroupSize` the group reaches wins. No rules: no super tiles. */
  readonly rules: ReadonlyArray<SuperTileRule>;
}

/** Everything that defines a level. Plain data, so it can live in a JSON asset. */
export interface GameConfig {
  /** Board width in cells: the task's N. */
  readonly cols: number;
  /** Board height in cells: the task's M. */
  readonly rows: number;
  /** Number of tile colors. */
  readonly colors: number;
  /** Smallest color group a tap can burn. */
  readonly minGroupSize: number;
  /** Moves the player has: the task's Y. */
  readonly moves: number;
  /** Score that wins the game: the task's X. */
  readonly targetScore: number;
  /** How many times a board without moves is reshuffled before the game is lost. */
  readonly maxShuffles: number;
  readonly score: ScoreConfig;
  readonly boosters: BoostersConfig;
  readonly superTiles: SuperTilesConfig;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  cols: 9,
  rows: 10,
  colors: 5,
  minGroupSize: 2,
  moves: 30,
  targetScore: 500,
  maxShuffles: 3,
  score: { groupMultiplier: 1, blastTilePoints: 2 },
  boosters: {
    bomb: { charges: 3, radius: 1 },
    teleport: { charges: 5 },
  },
  superTiles: {
    radius: 2,
    rules: [
      { minGroupSize: 5, kinds: ['row', 'column'] },
      { minGroupSize: 7, kinds: ['radius'] },
      { minGroupSize: 9, kinds: ['board'] },
    ],
  },
};

/** Lists everything wrong with a config. An empty list means the config is usable. */
export function validateGameConfig(config: GameConfig): string[] {
  const problems: string[] = [];
  const requireInteger = (name: string, value: number, min: number): void => {
    if (!Number.isInteger(value) || value < min) {
      problems.push(`${name} must be an integer of at least ${min}, got ${value}`);
    }
  };

  if (!isObject(config)) {
    return ['the config must be an object'];
  }
  requireInteger('cols', config.cols, 1);
  requireInteger('rows', config.rows, 1);
  requireInteger('colors', config.colors, 1);
  requireInteger('minGroupSize', config.minGroupSize, 1);
  if (problems.length === 0 && config.cols * config.rows < config.minGroupSize) {
    problems.push('the board is too small to hold a group of minGroupSize tiles');
  }
  requireInteger('moves', config.moves, 1);
  requireInteger('targetScore', config.targetScore, 1);
  requireInteger('maxShuffles', config.maxShuffles, 0);

  if (!isObject(config.score)) {
    problems.push('score is missing');
  } else {
    requireInteger('score.groupMultiplier', config.score.groupMultiplier, 1);
    requireInteger('score.blastTilePoints', config.score.blastTilePoints, 0);
  }

  if (!isObject(config.boosters) || !isObject(config.boosters.bomb)) {
    problems.push('boosters.bomb is missing');
  } else {
    requireInteger('boosters.bomb.charges', config.boosters.bomb.charges, 0);
    requireInteger('boosters.bomb.radius', config.boosters.bomb.radius, 0);
  }
  if (!isObject(config.boosters) || !isObject(config.boosters.teleport)) {
    problems.push('boosters.teleport is missing');
  } else {
    requireInteger('boosters.teleport.charges', config.boosters.teleport.charges, 0);
  }

  if (!isObject(config.superTiles) || !Array.isArray(config.superTiles.rules)) {
    problems.push('superTiles.rules is missing');
  } else {
    requireInteger('superTiles.radius', config.superTiles.radius, 0);
    config.superTiles.rules.forEach((rule, index) => {
      const name = `superTiles.rules[${index}]`;
      requireInteger(`${name}.minGroupSize`, rule.minGroupSize, Math.max(1, config.minGroupSize));
      const kinds: ReadonlyArray<SuperTileKind> = Array.isArray(rule.kinds) ? rule.kinds : [];
      if (kinds.length === 0) {
        problems.push(`${name}.kinds must list at least one super tile kind`);
      }
      for (const kind of kinds) {
        if (SUPER_TILE_KINDS.indexOf(kind) < 0) {
          problems.push(`${name}.kinds has an unknown kind "${kind}"`);
        }
      }
    });
  }
  return problems;
}

/** Throws a readable error when the config cannot be used. */
export function assertValidGameConfig(config: GameConfig): void {
  const problems = validateGameConfig(config);
  if (problems.length > 0) {
    throw new Error(`Invalid game config: ${problems.join('; ')}`);
  }
}

function isObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}
