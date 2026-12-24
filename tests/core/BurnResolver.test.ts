import { describe, expect, it } from 'vitest';
import { Board } from '../../assets/scripts/core/board/Board';
import { Cell } from '../../assets/scripts/core/board/Grid';
import { SuperTile } from '../../assets/scripts/core/board/Tile';
import { BurnResolver, BurnWave } from '../../assets/scripts/core/rules/BurnResolver';
import {
  ColumnShape,
  RadiusShape,
  RowShape,
  WholeBoardShape,
} from '../../assets/scripts/core/shapes/AreaShapes';
import { boardOf, render } from '../helpers/AsciiBoard';
import { at, keys } from '../helpers/Cells';

const resolver = new BurnResolver({
  row: new RowShape(),
  column: new ColumnShape(),
  radius: new RadiusShape(1),
  board: new WholeBoardShape(),
});

function superTileAt(board: Board, cell: Cell): SuperTile {
  const tile = board.get(cell);
  if (tile === null || tile.type !== 'super') {
    throw new Error(`No super tile in (${cell.col}, ${cell.row})`);
  }
  return tile;
}

function summary(waves: BurnWave[]): unknown[] {
  return waves.map((wave) => ({
    pattern: wave.pattern,
    origin: wave.origin,
    burned: wave.tiles.length,
  }));
}

describe('BurnResolver', () => {
  it('removes the tiles of an area and reports them as one wave', () => {
    const board = boardOf(['AAB', 'BAB']);

    const waves = resolver.burnArea(board, at(0, 0), [at(0, 0), at(1, 0), at(1, 1)], 'group');

    expect(render(board)).toEqual(['..B', 'B.B']);
    expect(summary(waves)).toEqual([{ pattern: 'group', origin: at(0, 0), burned: 3 }]);
    expect(keys(waves[0]?.tiles.map((burned) => burned.cell) ?? [])).toEqual(
      keys([at(0, 0), at(1, 0), at(1, 1)]),
    );
  });

  it('ignores cells of the area that are already empty', () => {
    const board = boardOf(['A.A']);

    const waves = resolver.burnArea(board, at(0, 0), [at(0, 0), at(1, 0), at(2, 0)], 'row');

    expect(summary(waves)).toEqual([{ pattern: 'row', origin: at(0, 0), burned: 2 }]);
  });

  it('fires a super tile over its own area, the tile itself included', () => {
    const board = boardOf(['ABA', 'B-B', 'ABA']);

    const waves = resolver.fireSuperTile(board, superTileAt(board, at(1, 1)), at(1, 1));

    expect(render(board)).toEqual(['ABA', '...', 'ABA']);
    expect(summary(waves)).toEqual([{ pattern: 'row', origin: at(1, 1), burned: 3 }]);
  });

  it('sets off a super tile caught in the blast, as a wave of its own', () => {
    const board = boardOf([
      'ABA', //
      '-A|',
      'BAB',
    ]);

    const waves = resolver.fireSuperTile(board, superTileAt(board, at(0, 1)), at(0, 1));

    expect(render(board)).toEqual(['AB.', '...', 'BA.']);
    expect(summary(waves)).toEqual([
      { pattern: 'row', origin: at(0, 1), burned: 3 },
      { pattern: 'column', origin: at(2, 1), burned: 2 },
    ]);
  });

  it('follows the chain through several super tiles', () => {
    const board = boardOf([
      '-AB|', //
      'ABAB',
      'BAB#',
    ]);

    const waves = resolver.fireSuperTile(board, superTileAt(board, at(0, 0)), at(0, 0));

    expect(render(board)).toEqual(['....', '....', '....']);
    expect(summary(waves)).toEqual([
      { pattern: 'row', origin: at(0, 0), burned: 4 },
      { pattern: 'column', origin: at(3, 0), burned: 2 },
      { pattern: 'board', origin: at(3, 2), burned: 6 },
    ]);
  });

  it('never fires the same super tile twice', () => {
    const board = boardOf(['-A-']);

    const waves = resolver.fireSuperTile(board, superTileAt(board, at(0, 0)), at(0, 0));

    expect(render(board)).toEqual(['...']);
    expect(summary(waves)).toEqual([{ pattern: 'row', origin: at(0, 0), burned: 3 }]);
  });

  it('lets any blast, such as a booster, trigger the super tiles inside it', () => {
    const board = boardOf([
      'ABA', //
      'B|B',
      'ABA',
      'BAB',
    ]);
    const blast = new RadiusShape(1).cells(board, at(0, 0));

    const waves = resolver.burnArea(board, at(0, 0), blast, 'radius');

    expect(render(board)).toEqual(['..A', '..B', 'A.A', 'B.B']);
    expect(summary(waves)).toEqual([
      { pattern: 'radius', origin: at(0, 0), burned: 4 },
      { pattern: 'column', origin: at(1, 1), burned: 2 },
    ]);
  });

  it('burns every tile exactly once across all waves', () => {
    const board = boardOf(['-|-', '|#|', '-|-']);

    const waves = resolver.fireSuperTile(board, superTileAt(board, at(1, 1)), at(1, 1));
    const burnedIds = waves.flatMap((wave) => wave.tiles.map((burned) => burned.tile.id));

    expect(burnedIds).toHaveLength(9);
    expect(new Set(burnedIds).size).toBe(9);
  });
});
