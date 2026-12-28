import { BoardSnapshot } from '../core/board/Board';
import { Cell, cellOfIndex, sameCell } from '../core/board/Grid';
import { Tile, TileId } from '../core/board/Tile';
import { BoardLayout } from './BoardLayout';
import { Point } from './Geometry';
import { TileView } from './TileView';

/** Added to the draw order of tiles that must not be covered, far above any row of the board. */
const TOP_LAYER_LIFT = 1000;

/**
 * The tiles standing on the board: finds the node of a tile by its id, puts it in its cell and
 * keeps the order in which the tiles cover each other.
 *
 * Nodes come from a pool that outlives any one board: if the board is redrawn in the middle of a
 * turn, the tiles that are still burning return to the pool later.
 */
export class BoardTiles {
  private readonly views = new Map<TileId, TileView>();
  private readonly pool = new cc.NodePool(TileView);
  private layout: BoardLayout | null = null;
  private rows = 0;

  constructor(
    private readonly prefab: cc.Prefab,
    private readonly layer: cc.Node,
  ) {}

  /** Puts the tiles of this board in place of the ones that stood here. */
  public show(board: BoardSnapshot, layout: BoardLayout): void {
    this.views.forEach((view) => this.recycle(view));
    this.views.clear();
    this.layout = layout;
    this.rows = board.rows;
    board.tiles.forEach((tile, index) => {
      if (tile !== null) {
        this.add(tile, cellOfIndex(board, index));
      }
    });
  }

  /** The middle of the cell, in the coordinates of the tile layer. */
  public positionOf(cell: Cell): Point {
    if (this.layout === null) {
      throw new Error('BoardTiles: there are no cells before a board is shown');
    }
    return this.layout.positionOf(cell);
  }

  /** The middle of the cell in world coordinates, for whatever is drawn outside the tile layer. */
  public worldPositionOf(cell: Cell): cc.Vec2 {
    const position = this.positionOf(cell);
    return this.layer.convertToWorldSpaceAR(cc.v2(position.x, position.y));
  }

  public add(tile: Tile, cell: Cell): TileView {
    const node = this.pool.get() ?? cc.instantiate(this.prefab);
    const view = node.getComponent(TileView);
    if (view === null) {
      throw new Error('BoardTiles: the tile prefab has no TileView on its root node');
    }
    view.show(tile, cell, this.positionOf(cell));
    node.parent = this.layer;
    this.applyDrawOrder(view);
    this.views.set(tile.id, view);
    return view;
  }

  /** Slides the tile to another cell. */
  public move(id: TileId, to: Cell, duration: number): Promise<void> {
    const view = this.viewOf(id);
    const moving = view.moveTo(to, this.positionOf(to), duration);
    this.applyDrawOrder(view);
    return moving;
  }

  /** Lets the tile fall into a cell below. The promise resolves when it lands. */
  public drop(id: TileId, to: Cell, duration: number): Promise<void> {
    const view = this.viewOf(id);
    const falling = view.fallTo(to, this.positionOf(to), duration);
    this.applyDrawOrder(view);
    return falling;
  }

  /**
   * Takes the tile off the books: from now on it is only an animation. Whoever has taken it
   * recycles it when the animation is over.
   */
  public take(id: TileId): TileView {
    const view = this.viewOf(id);
    this.views.delete(id);
    return view;
  }

  /** Returns the node of the tile to the pool, which stops everything that animates it. */
  public recycle(view: TileView): void {
    this.pool.put(view.node);
  }

  /** Tells the player that tapping this cell did nothing. */
  public refuse(cell: Cell): void {
    this.views.forEach((view) => {
      if (sameCell(view.cell, cell)) {
        view.shake();
      }
    });
  }

  /** Marks the tile in the cell as picked and lets go of any other; null picks none. */
  public select(cell: Cell | null): void {
    this.views.forEach((view) => {
      const picked = cell !== null && sameCell(view.cell, cell);
      if (picked !== view.isPicked) {
        view.setPicked(picked);
        this.applyDrawOrder(view);
      }
    });
  }

  /** Destroys the spare nodes: they are in no scene, so they do not go away with one. */
  public dispose(): void {
    this.pool.clear();
  }

  private viewOf(id: TileId): TileView {
    const view = this.views.get(id);
    if (view === undefined) {
      throw new Error(`BoardTiles: a step refers to tile ${id}, which is not on the board`);
    }
    return view;
  }

  /**
   * Cubes stand on each other: a tile hides the top face of the tile below it, so upper rows
   * are drawn over lower ones. Super tiles are objects rather than cubes and their art sticks
   * out of the cell, so they go on top of everything; so does a tile the player has picked.
   */
  private applyDrawOrder(view: TileView): void {
    const rowsFromBottom = this.rows - view.cell.row;
    const onTop = view.tile.type === 'super' || view.isPicked;
    view.node.zIndex = rowsFromBottom + (onTop ? TOP_LAYER_LIFT : 0);
  }
}
