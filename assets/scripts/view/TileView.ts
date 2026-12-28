import { Cell } from '../core/board/Grid';
import { SuperTileKind, Tile } from '../core/board/Tile';
import { Point } from './Geometry';
import { runTween } from './Tweens';

const { ccclass, property } = cc._decorator;

const BURN_SWELL = 1.15;
const BURN_SWELL_TIME = 0.06;
const BURN_TIME = 0.14;
const GATHERED_SCALE = 0.35;
const APPEAR_TIME = 0.24;
const LAND_SQUASH = 0.9;
const LAND_TIME = 0.14;
const SHAKE_ANGLE = 7;
const SHAKE_STEP_TIME = 0.05;
const PICKED_SCALE = 1.12;
const PICKED_HALF_TIME = 0.35;

/**
 * One tile on screen. It knows how every kind of tile looks and how a tile moves; where it
 * stands and when it moves is decided by the board.
 */
@ccclass
export class TileView extends cc.Component {
  @property(cc.Sprite)
  private sprite: cc.Sprite | null = null;

  @property({
    type: [cc.SpriteFrame],
    tooltip: 'Color tiles, in the order of the color indices of the game',
  })
  private colorFrames: cc.SpriteFrame[] = [];

  @property({ type: cc.SpriteFrame, tooltip: 'Super tile that burns its row' })
  private rowFrame: cc.SpriteFrame | null = null;

  @property({ type: cc.SpriteFrame, tooltip: 'Super tile that burns its column' })
  private columnFrame: cc.SpriteFrame | null = null;

  @property({ type: cc.SpriteFrame, tooltip: 'Super tile that burns everything around it' })
  private radiusFrame: cc.SpriteFrame | null = null;

  @property({ type: cc.SpriteFrame, tooltip: 'Super tile that burns the whole board' })
  private boardFrame: cc.SpriteFrame | null = null;

  @property({
    type: [cc.Color],
    tooltip: 'Color of the shards a color tile bursts into, in the same order as the frames',
  })
  private burstColors: cc.Color[] = [];

  @property({ tooltip: 'Color of the shards a super tile bursts into' })
  private superBurstColor: cc.Color = cc.color(255, 236, 150);

  private shownTile: Tile | null = null;
  private currentCell: Cell = { col: 0, row: 0 };
  private shaking: cc.Tween | null = null;
  private breathing: cc.Tween | null = null;

  /** The tile of the model this node shows. */
  public get tile(): Tile {
    if (this.shownTile === null) {
      throw new Error('This tile view has not been given a tile to show');
    }
    return this.shownTile;
  }

  /** The cell the tile stands in, or is on its way to. */
  public get cell(): Cell {
    return this.currentCell;
  }

  /** True while the player holds this tile picked for a two-tap action. */
  public get isPicked(): boolean {
    return this.breathing !== null;
  }

  /** The color of the shards this tile bursts into. */
  public get burstColor(): cc.Color {
    const tile = this.tile;
    const ownColor = tile.type === 'color' ? this.burstColors[tile.color] : undefined;
    return ownColor ?? this.superBurstColor;
  }

  /** How many colors of tiles this prefab can draw. */
  public get colorCount(): number {
    return this.colorFrames.length;
  }

  /** Dresses the node as the tile and undoes whatever earlier animations left behind. */
  public show(tile: Tile, cell: Cell, position: Point): void {
    if (this.sprite === null) {
      throw new Error('TileView: the sprite is not set in the prefab');
    }
    this.sprite.spriteFrame = this.frameOf(tile);
    this.shownTile = tile;
    this.currentCell = cell;
    this.node.setPosition(position.x, position.y);
    this.node.scale = 1;
    this.node.opacity = 255;
    this.node.angle = 0;
  }

  /** Slides to another cell: a swap or a shuffle. */
  public moveTo(cell: Cell, position: Point, duration: number): Promise<void> {
    this.currentCell = cell;
    return runTween(
      cc.tween(this.node).to(duration, { x: position.x, y: position.y }, { easing: 'sineInOut' }),
    );
  }

  /**
   * Falls into a cell below, picking up speed, and gives a little when it lands. The promise
   * resolves on landing: the tile is in its place, and there is no need to wait for the rest.
   */
  public fallTo(cell: Cell, position: Point, duration: number): Promise<void> {
    this.currentCell = cell;
    return new Promise<void>((land) => {
      cc.tween(this.node)
        .to(duration, { x: position.x, y: position.y }, { easing: 'quadIn' })
        .call(land)
        .to(LAND_TIME / 3, { scaleY: LAND_SQUASH })
        .to((LAND_TIME * 2) / 3, { scaleY: 1 }, { easing: 'backOut' })
        .start();
    });
  }

  /**
   * Disappears: the tile has been burned. It waits for `delay` seconds, swells for an instant
   * and bursts; `onBurst` is called at that moment.
   */
  public burn(delay: number, onBurst: () => void): Promise<void> {
    return runTween(
      cc
        .tween(this.node)
        .delay(delay)
        .to(BURN_SWELL_TIME, { scale: BURN_SWELL })
        .call(onBurst)
        .to(BURN_TIME, { scale: 0, opacity: 0 }, { easing: 'quadIn' }),
    );
  }

  /** Flies into the point and vanishes there: the tile becomes a part of a reward. */
  public gatherTo(position: Point, duration: number): Promise<void> {
    return runTween(
      cc
        .tween(this.node)
        .to(
          duration,
          { x: position.x, y: position.y, scale: GATHERED_SCALE, opacity: 0 },
          { easing: 'backIn' },
        ),
    );
  }

  /**
   * Pops up from nothing: a super tile given as a reward. It may begin to fall before it has
   * grown, so whatever moves a tile must not stop its other animations.
   */
  public appear(): void {
    this.node.scale = 0;
    cc.tween(this.node).to(APPEAR_TIME, { scale: 1 }, { easing: 'backOut' }).start();
  }

  /** Marks the tile as picked: it breathes until it is let go. */
  public setPicked(picked: boolean): void {
    if (this.breathing !== null) {
      this.breathing.stop();
      this.breathing = null;
      this.node.scale = 1;
    }
    if (picked) {
      this.breathing = cc
        .tween(this.node)
        .repeatForever(
          cc
            .tween()
            .to(PICKED_HALF_TIME, { scale: PICKED_SCALE }, { easing: 'sineInOut' })
            .to(PICKED_HALF_TIME, { scale: 1 }, { easing: 'sineInOut' }),
        )
        .start();
    }
  }

  /** Wobbles in place: tapping this tile did nothing. */
  public shake(): void {
    if (this.shaking !== null) {
      this.shaking.stop();
    }
    this.node.angle = 0;
    this.shaking = cc
      .tween(this.node)
      .to(SHAKE_STEP_TIME, { angle: SHAKE_ANGLE })
      .to(SHAKE_STEP_TIME * 2, { angle: -SHAKE_ANGLE })
      .to(SHAKE_STEP_TIME, { angle: 0 })
      .start();
  }

  /** Called by cc.NodePool when the node is put away: nothing may keep animating it. */
  public unuse(): void {
    cc.Tween.stopAllByTarget(this.node);
    this.shaking = null;
    this.breathing = null;
    this.shownTile = null;
  }

  private frameOf(tile: Tile): cc.SpriteFrame {
    const frame = tile.type === 'color' ? this.colorFrames[tile.color] : this.superFrame(tile.kind);
    if (!frame) {
      const name = tile.type === 'color' ? `color ${tile.color}` : `the "${tile.kind}" super tile`;
      throw new Error(`TileView: the prefab has no sprite frame for ${name}`);
    }
    return frame;
  }

  /** A new kind of super tile does not compile until it has a frame here. */
  private superFrame(kind: SuperTileKind): cc.SpriteFrame | null {
    const frames: Record<SuperTileKind, cc.SpriteFrame | null> = {
      row: this.rowFrame,
      column: this.columnFrame,
      radius: this.radiusFrame,
      board: this.boardFrame,
    };
    return frames[kind];
  }
}
