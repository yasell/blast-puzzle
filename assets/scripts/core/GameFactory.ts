import { BombHandler } from './actions/BombHandler';
import { Burner } from './actions/Burner';
import { TapHandler } from './actions/TapHandler';
import { TeleportHandler } from './actions/TeleportHandler';
import { Board } from './board/Board';
import { BoardBuilder, TileLayout } from './board/BoardBuilder';
import { TileFactory } from './board/TileFactory';
import { ActionHandlers, Game } from './Game';
import { GameConfig, assertValidGameConfig } from './GameConfig';
import { GameState } from './GameState';
import { QuadraticScorePolicy } from './policies/QuadraticScorePolicy';
import { SuperTilePolicy } from './policies/SuperTilePolicy';
import { IRandom } from './random/IRandom';
import { BoardSettler } from './rules/BoardSettler';
import { BurnResolver, SuperTileShapes } from './rules/BurnResolver';
import { Gravity } from './rules/Gravity';
import { GroupFinder } from './rules/GroupFinder';
import { MoveFinder } from './rules/MoveFinder';
import { Refill } from './rules/Refill';
import { Shuffler } from './rules/Shuffler';
import { ColumnShape, RadiusShape, RowShape, WholeBoardShape } from './shapes/AreaShapes';

const BOARD_GENERATION_ATTEMPTS = 100;

/**
 * Assembles a game: the one place in the core that knows which implementation goes where.
 *
 * All randomness comes from `random`, so the same config, seed and actions always produce the
 * same game. Pass a `layout` to start from a hand-made board instead of a random one.
 */
export function createGame(config: GameConfig, random: IRandom, layout?: TileLayout): Game {
  assertValidGameConfig(config);

  const tiles = new TileFactory(config.colors, random);
  const groups = new GroupFinder();
  const moveFinder = new MoveFinder(groups, config.minGroupSize);
  const shapes: SuperTileShapes = {
    row: new RowShape(),
    column: new ColumnShape(),
    radius: new RadiusShape(config.superTiles.radius),
    board: new WholeBoardShape(),
  };
  const burner = new Burner(new BurnResolver(shapes), new QuadraticScorePolicy(config.score));
  const handlers: ActionHandlers = {
    tap: new TapHandler(
      groups,
      burner,
      new SuperTilePolicy(config.superTiles.rules, random, tiles),
      config.minGroupSize,
    ),
    bomb: new BombHandler(burner, new RadiusShape(config.boosters.bomb.radius)),
    teleport: new TeleportHandler(),
  };

  const builder = new BoardBuilder(tiles);
  const board =
    layout === undefined
      ? playableRandomBoard(builder, config, moveFinder)
      : builder.fromLayout(layout, config);

  return new Game(
    new GameState(board, config),
    handlers,
    new BoardSettler(new Gravity(), new Refill(tiles)),
    moveFinder,
    new Shuffler(random, moveFinder, config.minGroupSize),
  );
}

/** A random board the player can actually start on: it has at least one move. */
function playableRandomBoard(
  builder: BoardBuilder,
  config: GameConfig,
  moveFinder: MoveFinder,
): Board {
  for (let attempt = 0; attempt < BOARD_GENERATION_ATTEMPTS; attempt++) {
    const board = builder.random(config);
    if (moveFinder.hasMove(board)) {
      return board;
    }
  }
  throw new Error('Could not generate a board with a move; check the colors and the board size');
}
