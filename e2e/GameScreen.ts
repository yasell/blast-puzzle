import { Page } from 'playwright';
import { expect, vi } from 'vitest';
import { GameAction } from '../assets/scripts/core/actions/GameAction';
import { Board, ReadonlyBoard } from '../assets/scripts/core/board/Board';
import { Cell, GridSize } from '../assets/scripts/core/board/Grid';
import { Tile } from '../assets/scripts/core/board/Tile';
import { Game } from '../assets/scripts/core/Game';
import { BoardLayout } from '../assets/scripts/view/BoardLayout';
import { Point } from '../assets/scripts/view/Geometry';
// Only the types: the components themselves cannot be loaded without the engine.
import type { BurnEffects } from '../assets/scripts/view/BurnEffects';
import type { TileView } from '../assets/scripts/view/TileView';
import { symbolOf } from '../tests/helpers/AsciiBoard';
import { Platform } from './BuiltGame';

const TILE_LAYER = 'Canvas/Field/Board/Tiles';
/** The tile art, with the same numbers as on the BoardView of the scene. */
const TILE = { cellSize: 100, lip: 12 };
/** Decides only how much the grid is scaled down, and the scale is taken from the scene itself. */
const ANY_AREA = { width: 1000, height: 1000 };

/** Far longer than any turn, and enough for the engine to load on a slow machine. */
const PATIENCE = 10_000;
/** How often the screen is looked at. The next tap must come right after the tiles have landed. */
const LOOK_INTERVAL = 5;

/** What is on the screen, in a form that reads well in the report of a failed test. */
export interface Picture {
  /** Nodes of tiles, those of burned tiles included until they are gone. */
  readonly tileCount: number;
  /** The board row by row. A tile gets here only by standing exactly in the place of a cell. */
  readonly board: string[];
  /** True when every tile is upright, opaque and of its full size. */
  readonly tilesAtRest: boolean;
  readonly moves: string;
  readonly score: string;
  readonly bombs: string;
  readonly teleports: string;
  /** The headline of the end screen, or null while it is closed. */
  readonly result: string | null;
  /** The lines under the headline, or null as well. */
  readonly details: string | null;
}

/** What the screen must show as soon as a turn has been played: the next tap may follow at once. */
export function positionOf(game: Game): Partial<Picture> {
  const { movesLeft, boosters } = game.snapshot();
  return {
    tileCount: game.board.cols * game.board.rows,
    board: draw(game.board),
    moves: String(movesLeft),
    bombs: String(boosters.bomb),
    teleports: String(boosters.teleport),
  };
}

/** What the screen must come to if it is left alone: the score is counted up, nothing moves. */
export function finalPositionOf(game: Game): Partial<Picture> {
  const { score, targetScore } = game.snapshot();
  return { ...positionOf(game), score: `${score}/${targetScore}`, tilesAtRest: true };
}

/**
 * The screen of the built game: tapped with real input events and read from the nodes of the
 * scene. The private parts of the components stay out of it, so they are free to change.
 */
export class GameScreen {
  private readonly layout: BoardLayout;

  constructor(
    private readonly page: Page,
    private readonly platform: Platform,
    private readonly grid: GridSize,
  ) {
    this.layout = new BoardLayout(grid, ANY_AREA, TILE);
  }

  /**
   * Waits until the screen shows all of this and returns the first picture that does, with
   * everything else that was on the screen at that moment. If there is none, fails with the
   * difference.
   */
  public async shows(expected: Partial<Picture>, message?: string): Promise<Picture> {
    const look = async (): Promise<Picture> => {
      const picture = await this.look();
      expect(picture).toMatchObject(expected);
      return picture;
    };
    const picture = await vi.waitFor(look, { timeout: PATIENCE, interval: LOOK_INTERVAL, message });
    // A tile that slows down on its way, as in a reshuffle, may get to its place one frame before
    // the animation is over, and the game takes no taps until it is.
    await this.page.evaluate(() => new Promise(requestAnimationFrame));
    return picture;
  }

  /** Makes the taps that the action consists of. */
  public async perform(action: GameAction): Promise<void> {
    switch (action.type) {
      case 'tap':
        await this.tapCell(action.cell);
        break;
      case 'bomb':
        await this.tapNode('Canvas/Boosters/Bomb');
        await this.tapCell(action.cell);
        break;
      case 'teleport':
        await this.tapNode('Canvas/Boosters/Teleport');
        await this.tapCell(action.from);
        await this.tapCell(action.to);
        break;
    }
  }

  public async tapRestart(): Promise<void> {
    await this.tapNode('Canvas/Result/Window/Panel/Restart');
  }

  /** The side of a cell on the page, in CSS pixels: what a finger has to hit. */
  public async cellSide(): Promise<number> {
    const first = await this.locate(TILE_LAYER, this.layout.positionOf({ col: 0, row: 0 }));
    const next = await this.locate(TILE_LAYER, this.layout.positionOf({ col: 1, row: 0 }));
    return Math.hypot(next.x - first.x, next.y - first.y);
  }

  /** From now on no tile can burst: the effect fails with this error, as if it had a bug. */
  public async breakBursts(message: string): Promise<void> {
    await this.page.evaluate(failOnBurst, message);
  }

  private async tapCell(cell: Cell): Promise<void> {
    await this.tapNode(TILE_LAYER, this.layout.positionOf(cell));
  }

  private async tapNode(path: string, offset: Point = { x: 0, y: 0 }): Promise<void> {
    await this.platform.tap(this.page, await this.locate(path, offset));
  }

  private locate(path: string, offset: Point): Promise<Point> {
    return this.page.evaluate(pointOnPage, { path, offset });
  }

  private async look(): Promise<Picture> {
    const { tiles, ...picture } = await this.page.evaluate(readScene, TILE_LAYER);
    const board = new Board(this.grid.cols, this.grid.rows);
    for (const { tile, position } of tiles) {
      const cell = this.layout.cellAt(position);
      if (cell !== null && samePoint(this.layout.positionOf(cell), position)) {
        board.set(cell, tile);
      }
    }
    return { ...picture, tileCount: tiles.length, board: draw(board) };
  }
}

function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

/**
 * The board as text, in the symbols of `AsciiBoard`. Every tile comes with its id, which tells a
 * new tile from a burned one of the same color.
 */
function draw(board: ReadonlyBoard): string[] {
  const rows: string[] = [];
  board.forEachCell((cell, tile) => {
    const text = `${symbolOf(tile)}${tile?.id ?? ''}`;
    rows[cell.row] = (rows[cell.row] ?? '') + text.padEnd(5);
  });
  return rows;
}

/** What `readScene` brings from the page: tiles as they are, everything else as in the picture. */
interface Scene extends Omit<Picture, 'tileCount' | 'board'> {
  readonly tiles: ReadonlyArray<{ readonly tile: Tile; readonly position: Point }>;
}

/** Runs in the page, next to the engine, and can use nothing from this module. */
function readScene(tileLayer: string): Scene {
  const textOf = (path: string): string => cc.find(path).getComponent(cc.Label).string;
  const nodes = cc.find(tileLayer).children;
  const isOver = cc.find('Canvas/Result/Window').active;
  return {
    tiles: nodes.map((node) => ({
      tile: (node.getComponent('TileView') as TileView).tile,
      position: { x: node.x, y: node.y },
    })),
    tilesAtRest: nodes.every(
      ({ scaleX, scaleY, opacity, angle }) =>
        scaleX === 1 && scaleY === 1 && opacity === 255 && angle === 0,
    ),
    moves: textOf('Canvas/Hud/Moves'),
    score: textOf('Canvas/Hud/Score'),
    bombs: textOf('Canvas/Boosters/Bomb/Count'),
    teleports: textOf('Canvas/Boosters/Teleport/Count'),
    result: isOver ? textOf('Canvas/Result/Window/Panel/Title') : null,
    details: isOver ? textOf('Canvas/Result/Window/Panel/Details') : null,
  };
}

/** Runs in the page as well. */
function failOnBurst(message: string): void {
  const effects = cc.find('Canvas/Field/Board/Effects').getComponent('BurnEffects') as BurnEffects;
  effects.burst = () => {
    throw new Error(message);
  };
}

/** Runs in the page as well: where a point of a node is on the page, in CSS pixels. */
function pointOnPage({ path, offset }: { path: string; offset: Point }): Point {
  const world = cc.find(path).convertToWorldSpaceAR(cc.v2(offset.x, offset.y));
  const canvas = cc.game.canvas;
  const box = canvas.getBoundingClientRect();
  const viewport = cc.view.getViewportRect();
  // The point on the canvas, in its own pixels and from its top left corner.
  const x = world.x * cc.view.getScaleX() + viewport.x;
  const y = canvas.height - (world.y * cc.view.getScaleY() + viewport.y);
  if (box.width > box.height !== canvas.width > canvas.height) {
    // The engine has turned the canvas a quarter clockwise: its top is on the right.
    const density = canvas.width / box.height;
    return { x: box.right - y / density, y: box.top + x / density };
  }
  const density = canvas.width / box.width;
  return { x: box.left + x / density, y: box.top + y / density };
}
