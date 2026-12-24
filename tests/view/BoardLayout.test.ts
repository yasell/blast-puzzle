import { describe, expect, it } from 'vitest';
import { BoardLayout } from '../../assets/scripts/view/BoardLayout';
import { at } from '../helpers/Cells';

/** The art of the mockup: a 100 px cube face with a 12 px top face above it. */
const TILE = { cellSize: 100, lip: 12 };
const ROOMY_AREA = { width: 946, height: 1052 };

describe('a grid that fits its area', () => {
  const layout = new BoardLayout({ cols: 9, rows: 10 }, ROOMY_AREA, TILE);

  it('keeps the art at its own size', () => {
    expect(layout.scale).toBe(1);
  });

  it('centers the columns', () => {
    expect(layout.positionOf(at(0, 0)).x).toBe(-400);
    expect(layout.positionOf(at(4, 0)).x).toBe(0);
    expect(layout.positionOf(at(8, 0)).x).toBe(400);
  });

  it('counts rows from the top and leaves room for the top face of the first row', () => {
    // 10 rows and the 12 px lip are 1012 px high: the first row starts 12 px below the top.
    expect(layout.positionOf(at(0, 0)).y).toBe(506 - 12 - 50);
    expect(layout.positionOf(at(0, 9)).y).toBe(-506 + 50);
  });

  it('places rows above the board, where new tiles start to fall', () => {
    expect(layout.positionOf(at(3, -2)).y).toBe(layout.positionOf(at(3, 0)).y + 200);
  });
});

describe('a grid larger than its area', () => {
  it('is scaled down to fit the width', () => {
    const layout = new BoardLayout({ cols: 10, rows: 4 }, { width: 500, height: 2000 }, TILE);

    expect(layout.scale).toBe(0.5);
  });

  it('is scaled down to fit the height, the top face of the first row included', () => {
    const layout = new BoardLayout({ cols: 2, rows: 5 }, { width: 2000, height: 256 }, TILE);

    expect(layout.scale).toBe(0.5);
  });

  it('keeps the positions in the pixels of the art: the layer is scaled, not the grid', () => {
    const layout = new BoardLayout({ cols: 10, rows: 4 }, { width: 500, height: 2000 }, TILE);

    expect(layout.positionOf(at(9, 0)).x).toBe(450);
  });
});

describe('finding the cell under a point', () => {
  const grid = { cols: 9, rows: 10 };
  const layout = new BoardLayout(grid, ROOMY_AREA, TILE);

  it('returns the cell whose center was asked for, for every cell of the board', () => {
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        expect(layout.cellAt(layout.positionOf(at(col, row)))).toEqual(at(col, row));
      }
    }
  });

  it('gives the edge between two cells to the right and the lower one', () => {
    const corner = layout.positionOf(at(2, 3));

    expect(layout.cellAt({ x: corner.x + 50, y: corner.y - 50 })).toEqual(at(3, 4));
    expect(layout.cellAt({ x: corner.x + 49.9, y: corner.y - 49.9 })).toEqual(at(2, 3));
  });

  it('misses outside the grid, the top faces above the first row included', () => {
    const first = layout.positionOf(at(0, 0));
    const last = layout.positionOf(at(8, 9));

    expect(layout.cellAt({ x: first.x - 51, y: first.y })).toBeNull();
    expect(layout.cellAt({ x: first.x, y: first.y + 55 })).toBeNull();
    expect(layout.cellAt({ x: last.x + 50, y: last.y })).toBeNull();
    expect(layout.cellAt({ x: last.x, y: last.y - 50.1 })).toBeNull();
  });
});
