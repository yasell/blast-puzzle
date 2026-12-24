import { BoardSnapshot } from '../../assets/scripts/core/board/Board';
import { Cell } from '../../assets/scripts/core/board/Grid';
import { Tile } from '../../assets/scripts/core/board/Tile';
import { TileMove } from '../../assets/scripts/core/board/TileChanges';
import { TurnStep } from '../../assets/scripts/core/TurnResult';

/**
 * A stand-in for the view: knows nothing about the rules and only applies the steps of a turn to
 * the board as it was before the turn. If the result equals the model's board, the steps carry
 * everything the real view needs to stay in sync.
 *
 * It is strict on purpose: a step that burns a tile which is not there, or drops a tile into an
 * occupied cell, is a broken contract and throws.
 */
export function replaySteps(
  before: BoardSnapshot,
  steps: ReadonlyArray<TurnStep>,
): (Tile | null)[] {
  const tiles = before.tiles.slice();
  const indexOf = (cell: Cell): number => cell.row * before.cols + cell.col;

  const take = (cell: Cell, expectedId: number): Tile => {
    const tile = tiles[indexOf(cell)];
    if (!tile || tile.id !== expectedId) {
      throw new Error(`Expected tile ${expectedId} in (${cell.col}, ${cell.row})`);
    }
    tiles[indexOf(cell)] = null;
    return tile;
  };
  const put = (cell: Cell, tile: Tile): void => {
    if (tiles[indexOf(cell)] !== null) {
      throw new Error(`Cell (${cell.col}, ${cell.row}) is occupied`);
    }
    tiles[indexOf(cell)] = tile;
  };
  const moveAll = (moves: ReadonlyArray<TileMove>): void => {
    const lifted = moves.map((move) => take(move.from, move.id));
    moves.forEach((move, index) => put(move.to, lifted[index] as Tile));
  };

  for (const step of steps) {
    switch (step.type) {
      case 'burn':
        step.tiles.forEach((burned) => take(burned.cell, burned.tile.id));
        if (step.reward !== null) {
          put(step.origin, step.reward);
        }
        break;
      case 'swap':
      case 'shuffle':
        moveAll(step.moves);
        break;
      case 'settle':
        moveAll(step.moves);
        step.spawns.forEach((spawn) => put(spawn.cell, spawn.tile));
        break;
    }
  }
  return tiles;
}
