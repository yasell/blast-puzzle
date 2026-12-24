import { describe, expect, it } from 'vitest';
import { sameCell } from '../../assets/scripts/core/board/Grid';
import {
  ColumnShape,
  RadiusShape,
  RowShape,
  WholeBoardShape,
} from '../../assets/scripts/core/shapes/AreaShapes';
import { at, keys } from '../helpers/Cells';

const grid = { cols: 5, rows: 4 };

describe('area shapes', () => {
  it('row: every cell of the origin row', () => {
    expect(keys(new RowShape().cells(grid, at(2, 1)))).toEqual(
      keys([at(0, 1), at(1, 1), at(2, 1), at(3, 1), at(4, 1)]),
    );
  });

  it('column: every cell of the origin column', () => {
    expect(keys(new ColumnShape().cells(grid, at(2, 1)))).toEqual(
      keys([at(2, 0), at(2, 1), at(2, 2), at(2, 3)]),
    );
  });

  it('radius 1: the 3x3 square around the origin', () => {
    expect(keys(new RadiusShape(1).cells(grid, at(2, 1)))).toEqual(
      keys([
        at(1, 0),
        at(2, 0),
        at(3, 0),
        at(1, 1),
        at(2, 1),
        at(3, 1),
        at(1, 2),
        at(2, 2),
        at(3, 2),
      ]),
    );
  });

  it('radius: clipped at the edges of the board', () => {
    expect(keys(new RadiusShape(1).cells(grid, at(0, 0)))).toEqual(
      keys([at(0, 0), at(1, 0), at(0, 1), at(1, 1)]),
    );
    expect(new RadiusShape(2).cells(grid, at(4, 3))).toHaveLength(9);
  });

  it('radius 0: the origin alone', () => {
    expect(new RadiusShape(0).cells(grid, at(3, 2))).toEqual([at(3, 2)]);
  });

  it('radius: refuses a negative or fractional radius', () => {
    expect(() => new RadiusShape(-1)).toThrow(RangeError);
    expect(() => new RadiusShape(1.5)).toThrow(RangeError);
  });

  it('whole board: every cell, wherever the origin is', () => {
    expect(new WholeBoardShape().cells(grid)).toHaveLength(20);
  });

  it('every shape covers its origin and never leaves the board', () => {
    const shapes = [new RowShape(), new ColumnShape(), new RadiusShape(2), new WholeBoardShape()];
    const origin = at(4, 0);

    for (const shape of shapes) {
      const cells = shape.cells(grid, origin);

      expect(cells.some((cell) => sameCell(cell, origin))).toBe(true);
      expect(new Set(keys(cells)).size).toBe(cells.length);
      for (const cell of cells) {
        expect(cell.col >= 0 && cell.col < grid.cols && cell.row >= 0 && cell.row < grid.rows).toBe(
          true,
        );
      }
    }
  });
});
