/**
 * Headless balance check. Bots play thousands of seeded games on the real rules and report how
 * the level behaves, so the target score and the number of moves are chosen from numbers
 * rather than by feel. Possible only because the core runs without the engine.
 *
 *   npm run simulate
 *   npm run simulate -- --games 5000 --moves 20,25,30 --target 500
 *
 * Bots never use boosters: the level must be fair without them, boosters are the player's
 * safety net.
 */
import { Game } from '../assets/scripts/core/Game';
import { DEFAULT_GAME_CONFIG, GameConfig } from '../assets/scripts/core/GameConfig';
import { createGame } from '../assets/scripts/core/GameFactory';
import { SeededRandom } from '../assets/scripts/core/random/SeededRandom';
import { PossibleMove } from '../assets/scripts/core/rules/MoveFinder';

type Bot = (moves: PossibleMove[], random: SeededRandom) => PossibleMove | undefined;

const BOTS: Record<string, Bot> = {
  /** A careful player: fires super tiles as soon as they appear, otherwise burns the largest group. */
  greedy: (moves) => {
    let best = moves[0];
    for (const move of moves) {
      if (best === undefined || appeal(move) > appeal(best)) {
        best = move;
      }
    }
    return best;
  },
  /** A careless player: taps anything that burns. */
  casual: (moves, random) => moves[random.nextInt(moves.length)],
};

function appeal(move: PossibleMove): number {
  return move.type === 'super' ? Number.MAX_SAFE_INTEGER : move.size;
}

interface GameReport {
  readonly won: boolean;
  readonly lossReason: string | null;
  readonly score: number;
  readonly movesUsed: number;
  readonly shuffles: number;
  readonly superTiles: number;
}

function play(game: Game, config: GameConfig, bot: Bot, random: SeededRandom): GameReport {
  let superTiles = 0;
  while (game.snapshot().status === 'playing') {
    const move = bot(game.possibleMoves(), random);
    if (move === undefined) {
      throw new Error('A game in progress must have a move');
    }
    const result = game.dispatch({ type: 'tap', cell: move.cell });
    if (result.accepted) {
      superTiles += result.steps.filter((step) => step.type === 'burn' && step.reward).length;
    }
  }
  const end = game.snapshot();
  return {
    won: end.status === 'won',
    lossReason: end.lossReason,
    score: end.score,
    movesUsed: config.moves - end.movesLeft,
    shuffles: config.maxShuffles - end.shufflesLeft,
    superTiles,
  };
}

function simulate(config: GameConfig, botName: string, games: number, firstSeed: number): string {
  const bot = BOTS[botName];
  if (bot === undefined) {
    throw new Error(`Unknown bot "${botName}"`);
  }
  const reports: GameReport[] = [];
  for (let i = 0; i < games; i++) {
    const seed = firstSeed + i;
    const game = createGame(config, new SeededRandom(seed));
    reports.push(play(game, config, bot, new SeededRandom(seed * 7919 + 1)));
  }

  const wins = reports.filter((report) => report.won);
  const scores = reports.map((report) => report.score).sort((a, b) => a - b);
  const mean = (values: number[]): number =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
  const share = (part: number): string => `${((100 * part) / games).toFixed(1)}%`;

  return [
    botName.padEnd(7),
    `win ${share(wins.length).padStart(6)}`,
    `out of moves ${share(reports.filter((r) => r.lossReason === 'outOfMoves').length).padStart(6)}`,
    `dead board ${share(reports.filter((r) => r.lossReason === 'noMoves').length).padStart(5)}`,
    `score avg ${mean(scores).toFixed(0).padStart(5)}`,
    `median ${String(scores[Math.floor(scores.length / 2)] ?? 0).padStart(5)}`,
    `moves to win ${mean(wins.map((r) => r.movesUsed))
      .toFixed(1)
      .padStart(5)}`,
    `shuffles/game ${mean(reports.map((r) => r.shuffles)).toFixed(3)}`,
    `super tiles/game ${mean(reports.map((r) => r.superTiles)).toFixed(2)}`,
  ].join(' | ');
}

function readOptions(args: string[]): Map<string, string> {
  const options = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i];
    const value = args[i + 1];
    if (name === undefined || !name.startsWith('--') || value === undefined) {
      throw new Error('Options are passed as "--name value", for example: --games 2000');
    }
    options.set(name.slice(2), value);
  }
  return options;
}

const options = readOptions(process.argv.slice(2));
const numberOption = (name: string, fallback: number): number =>
  Number(options.get(name) ?? fallback);
const games = numberOption('games', 2000);
const firstSeed = numberOption('seed', 1);
const movesToTry = (options.get('moves') ?? String(DEFAULT_GAME_CONFIG.moves)).split(',');

for (const moves of movesToTry) {
  const config: GameConfig = {
    ...DEFAULT_GAME_CONFIG,
    moves: Number(moves),
    targetScore: numberOption('target', DEFAULT_GAME_CONFIG.targetScore),
    colors: numberOption('colors', DEFAULT_GAME_CONFIG.colors),
    cols: numberOption('cols', DEFAULT_GAME_CONFIG.cols),
    rows: numberOption('rows', DEFAULT_GAME_CONFIG.rows),
  };
  console.log(
    `\n${config.cols}x${config.rows}, ${config.colors} colors, ` +
      `target ${config.targetScore} in ${config.moves} moves, ${games} games per bot`,
  );
  for (const botName of Object.keys(BOTS)) {
    console.log(simulate(config, botName, games, firstSeed));
  }
}
