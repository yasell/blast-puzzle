import { describe, expect, it } from 'vitest';
import { Board } from '../../assets/scripts/core/board/Board';
import { Cell, cellIndex, cellOfIndex } from '../../assets/scripts/core/board/Grid';
import { ColorTile } from '../../assets/scripts/core/board/Tile';
import { boardOf, render } from '../helpers/AsciiBoard';
import { at } from '../helpers/Cells';

const red: ColorTile = { id: 1, type: 'color', color: 0 };
const blue: ColorTile = { id: 2, type: 'color', color: 1 };

describe('Board', () => {
  it('starts empty and returns what was put into a cell', () => {
    const board = new Board(3, 2);

    expect(board.get(at(2, 1))).toBeNull();
    board.set(at(2, 1), red);

    expect(board.get(at(2, 1))).toBe(red);
    expect(board.get(at(1, 1))).toBeNull();
  });

  it('swaps the contents of two cells', () => {
    const board = new Board(2, 1);
    board.set(at(0, 0), red);
    board.set(at(1, 0), blue);

    board.swap(at(0, 0), at(1, 0));

    expect(board.get(at(0, 0))).toBe(blue);
    expect(board.get(at(1, 0))).toBe(red);
  });

  it('visits cells row by row from the top-left one', () => {
    const visited: Cell[] = [];

    new Board(2, 2).forEachCell((cell) => visited.push(cell));

    expect(visited).toEqual([at(0, 0), at(1, 0), at(0, 1), at(1, 1)]);
  });

  it('knows which cells belong to it', () => {
    const board = new Board(3, 2);

    expect(board.contains(at(0, 0))).toBe(true);
    expect(board.contains(at(2, 1))).toBe(true);
    expect(board.contains(at(3, 0))).toBe(false);
    expect(board.contains(at(0, 2))).toBe(false);
    expect(board.contains(at(-1, 0))).toBe(false);
    expect(board.contains(at(0.5, 0))).toBe(false);
  });

  it('refuses to read or write outside its bounds', () => {
    const board = new Board(3, 2);

    expect(() => board.get(at(3, 0))).toThrow(RangeError);
    expect(() => board.set(at(0, -1), red)).toThrow(RangeError);
    expect(() => board.get(at(1.5, 0))).toThrow(RangeError);
  });

  it('refuses sizes that are not positive whole numbers', () => {
    expect(() => new Board(0, 3)).toThrow(RangeError);
    expect(() => new Board(3, -1)).toThrow(RangeError);
    expect(() => new Board(2.5, 3)).toThrow(RangeError);
  });

  it('hands out snapshots that later changes do not touch', () => {
    const board = boardOf(['AB', 'BA']);
    const snapshot = board.snapshot();

    board.set(at(0, 0), null);

    expect(snapshot.tiles[0]).not.toBeNull();
    expect(snapshot).toMatchObject({ cols: 2, rows: 2 });
    expect(render(board)).toEqual(['.B', 'BA']);
  });
});

describe('the row-by-row listing of a grid', () => {
  const grid = { cols: 3, rows: 2 };

  it('numbers the cells from the top-left one, a row at a time', () => {
    expect(cellIndex(grid, at(0, 0))).toBe(0);
    expect(cellIndex(grid, at(2, 0))).toBe(2);
    expect(cellIndex(grid, at(0, 1))).toBe(3);
    expect(cellIndex(grid, at(2, 1))).toBe(5);
  });

  it('finds the cell of a number: the two conversions undo each other', () => {
    for (let index = 0; index < grid.cols * grid.rows; index++) {
      expect(cellIndex(grid, cellOfIndex(grid, index))).toBe(index);
    }
    expect(cellOfIndex(grid, 4)).toEqual(at(1, 1));
  });
});
