import { CellTapListener, IBoardView } from '../app/IBoardView';
import { BoardSnapshot } from '../core/board/Board';
import { Cell, GridSize, cellOfIndex, sameCell } from '../core/board/Grid';
import { Tile, TileId } from '../core/board/Tile';
import { TileMove } from '../core/board/TileChanges';
import { BurnStep, SettleStep, TurnStep } from '../core/TurnResult';
import { BoardLayout } from './BoardLayout';
import { TileView } from './TileView';

const { ccclass, property } = cc._decorator;

const FALL_START_TIME = 0.12;
const FALL_TIME_PER_ROW = 0.11;
const SWAP_TIME = 0.25;
const SHUFFLE_TIME = 0.4;
/** Added to the draw order of tiles that must not be covered, far above any row of the board. */
const TOP_LAYER_LIFT = 1000;

/**
 * The board on screen: draws the tiles, plays the steps of a turn and reports taps as cells.
 *
 * The node of this component, less its padding, is the area the grid has to fit. The node carries
 * a mask, so tiles that drop in from above stay hidden until they cross its top edge.
 */
@ccclass
export class BoardView extends cc.Component implements IBoardView {
  @property({ type: cc.Prefab, tooltip: 'One tile; its root node carries a TileView' })
  private tilePrefab: cc.Prefab | null = null;

  @property({
    type: cc.Node,
    tooltip: 'Parent of the tile nodes; scaled as a whole to make the grid fit this node',
  })
  private tileLayer: cc.Node | null = null;

  @property({ tooltip: 'Side of a grid cell, in pixels of the tile art' })
  private cellSize = 100;

  @property({ tooltip: 'How far the tile art rises above its cell, in pixels of the art' })
  private tileLip = 12;

  @property({ tooltip: 'Space kept free between the edges of this node and the grid' })
  private padding = 0;

  private readonly tiles = new Map<TileId, TileView>();
  private pool: cc.NodePool | null = null;
  private layout: BoardLayout | null = null;
  private grid: GridSize = { cols: 0, rows: 0 };
  private listener: CellTapListener | null = null;

  public show(board: BoardSnapshot): void {
    this.clear();
    this.grid = { cols: board.cols, rows: board.rows };
    const area = {
      width: this.node.width - 2 * this.padding,
      height: this.node.height - 2 * this.padding,
    };
    this.layout = new BoardLayout(this.grid, area, { cellSize: this.cellSize, lip: this.tileLip });
    this.layer().scale = this.layout.scale;
    board.tiles.forEach((tile, index) => {
      if (tile !== null) {
        this.addTile(tile, cellOfIndex(board, index));
      }
    });
  }

  public async play(step: TurnStep): Promise<void> {
    await this.playStep(step);
  }

  public refuse(cell: Cell): void {
    this.tiles.forEach((view) => {
      if (sameCell(view.cell, cell)) {
        view.shake();
      }
    });
  }

  public select(cell: Cell | null): void {
    this.tiles.forEach((view) => {
      const picked = cell !== null && sameCell(view.cell, cell);
      if (picked !== view.isPicked) {
        view.setPicked(picked);
        this.applyDrawOrder(view);
      }
    });
  }

  /** How many colors of tiles the tile prefab can draw. */
  public get colorCount(): number {
    const view = (this.prefab().data as cc.Node).getComponent(TileView);
    return view === null ? 0 : view.colorCount;
  }

  public onCellTap(listener: CellTapListener): void {
    this.listener = listener;
  }

  protected onEnable(): void {
    this.node.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);
  }

  protected onDisable(): void {
    this.node.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);
  }

  protected onDestroy(): void {
    if (this.pool !== null) {
      this.pool.clear();
    }
  }

  private playStep(step: TurnStep): Promise<unknown> {
    switch (step.type) {
      case 'burn':
        return this.playBurn(step);
      case 'settle':
        return this.playSettle(step);
      case 'swap':
        return this.playMoves(step.moves, SWAP_TIME);
      case 'shuffle':
        return this.playMoves(step.moves, SHUFFLE_TIME);
    }
  }

  private async playBurn(step: BurnStep): Promise<void> {
    await Promise.all(step.tiles.map((burned) => this.burnTile(burned.tile.id)));
    if (step.reward !== null) {
      await this.addTile(step.reward, step.origin).appear();
    }
  }

  private async burnTile(id: TileId): Promise<void> {
    const view = this.tileOf(id);
    this.tiles.delete(id);
    await view.burn();
    this.tilePool().put(view.node);
  }

  /** Tiles fall into the gaps and new ones drop in from above the board, all at once. */
  private playSettle(step: SettleStep): Promise<unknown> {
    const falls = step.moves.map((move) =>
      this.dropTile(this.tileOf(move.id), move.to, move.to.row - move.from.row),
    );
    const arrivals = step.spawns.map((spawn) => {
      const start: Cell = { col: spawn.cell.col, row: spawn.fromRow };
      return this.dropTile(
        this.addTile(spawn.tile, start),
        spawn.cell,
        spawn.cell.row - spawn.fromRow,
      );
    });
    return Promise.all(falls.concat(arrivals));
  }

  private dropTile(view: TileView, to: Cell, rowsToFall: number): Promise<void> {
    const duration = FALL_START_TIME + FALL_TIME_PER_ROW * Math.sqrt(rowsToFall);
    const falling = view.fallTo(to, this.boardLayout().positionOf(to), duration);
    this.applyDrawOrder(view);
    return falling;
  }

  private playMoves(moves: ReadonlyArray<TileMove>, duration: number): Promise<unknown> {
    return Promise.all(
      moves.map((move) => {
        const view = this.tileOf(move.id);
        const moving = view.moveTo(move.to, this.boardLayout().positionOf(move.to), duration);
        this.applyDrawOrder(view);
        return moving;
      }),
    );
  }

  private addTile(tile: Tile, cell: Cell): TileView {
    const node = this.tilePool().get() ?? cc.instantiate(this.prefab());
    const view = node.getComponent(TileView);
    if (view === null) {
      throw new Error('BoardView: the tile prefab has no TileView on its root node');
    }
    view.show(tile, cell, this.boardLayout().positionOf(cell));
    node.parent = this.layer();
    this.applyDrawOrder(view);
    this.tiles.set(tile.id, view);
    return view;
  }

  /**
   * Cubes stand on each other: a tile hides the top face of the tile below it, so upper rows
   * are drawn over lower ones. Super tiles are objects rather than cubes and their art sticks
   * out of the cell, so they go on top of everything; so does a tile the player has picked.
   */
  private applyDrawOrder(view: TileView): void {
    const rowsFromBottom = this.grid.rows - view.cell.row;
    const onTop = view.tile.type === 'super' || view.isPicked;
    view.node.zIndex = rowsFromBottom + (onTop ? TOP_LAYER_LIFT : 0);
  }

  private clear(): void {
    const pool = this.tilePool();
    this.tiles.forEach((view) => pool.put(view.node));
    this.tiles.clear();
  }

  private onTouchEnd(event: cc.Event.EventTouch): void {
    const released = this.cellUnder(event.getLocation());
    const pressed = this.cellUnder(event.getStartLocation());
    if (released !== null && pressed !== null && sameCell(released, pressed)) {
      this.listener?.(released);
    }
  }

  private cellUnder(screenPoint: cc.Vec2): Cell | null {
    if (this.layout === null) {
      return null;
    }
    return this.layout.cellAt(this.layer().convertToNodeSpaceAR(screenPoint));
  }

  private tileOf(id: TileId): TileView {
    const view = this.tiles.get(id);
    if (view === undefined) {
      throw new Error(`BoardView: a step refers to tile ${id}, which is not on the board`);
    }
    return view;
  }

  private tilePool(): cc.NodePool {
    if (this.pool === null) {
      this.pool = new cc.NodePool(TileView);
    }
    return this.pool;
  }

  private boardLayout(): BoardLayout {
    if (this.layout === null) {
      throw new Error('BoardView: nothing can be animated before a board is shown');
    }
    return this.layout;
  }

  private layer(): cc.Node {
    if (this.tileLayer === null) {
      throw new Error('BoardView: the tile layer is not set in the scene');
    }
    return this.tileLayer;
  }

  private prefab(): cc.Prefab {
    if (this.tilePrefab === null) {
      throw new Error('BoardView: the tile prefab is not set in the scene');
    }
    return this.tilePrefab;
  }
}
