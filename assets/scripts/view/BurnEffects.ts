import { Point } from './Geometry';

const { ccclass, property } = cc._decorator;

const SHARD_TIME = 0.55;
const SHARD_MIN_REACH = 50;
const SHARD_MAX_REACH = 135;
const SHARD_RISE = 45;
const SHARD_DROP = 110;
const SHARD_MAX_SPIN = 540;
/** Every other shard is lighter than the tile, as if it caught the light. */
const SHARD_HIGHLIGHT = 0.45;
const BURST_FLASH_SCALE = 3.4;
const BURST_FLASH_TIME = 0.2;
const ROCKET_HEAD_SCALE = 2.4;
const BEAM_COLOR = cc.color(255, 238, 160);
const BEAM_MIN_GROW_TIME = 0.08;
const BEAM_FADE_TIME = 0.22;
/** The trail is a thin bright core inside a wide soft halo; both are shares of its nominal width. */
const BEAM_CORE = 0.3;
const BEAM_HALO = 2.2;
const RING_COLOR = cc.color(255, 244, 200);
const RING_START_WIDTH = 46;
const RING_END_WIDTH = 4;
const FLASH_SIZE = 4000;
const FLASH_OPACITY = 190;
const FLASH_IN_TIME = 0.06;
const FLASH_OUT_TIME = 0.32;
/** Nodes made ahead of time, so that the first large burn does not have to create them all. */
const SHARDS_IN_RESERVE = 120;
const SPARKS_IN_RESERVE = 40;

interface Ring {
  readonly graphics: cc.Graphics;
  readonly radius: number;
  readonly duration: number;
  elapsed: number;
}

/**
 * Hands out nodes made from a prefab and takes them back, so a burst creates no garbage.
 *
 * Declared above the component on purpose: the engine constructs the component once while this
 * script is loading, to read the default values of its properties, and the supplies are created
 * in that constructor.
 */
class NodeSupply {
  private readonly pool = new cc.NodePool();

  public take(
    prefab: cc.Prefab | null,
    parent: cc.Node,
    at: Point,
    color: cc.Color,
    scale: number,
  ): cc.Node {
    if (prefab === null) {
      throw new Error('BurnEffects: a prefab of the effects is not set in the scene');
    }
    const node = this.pool.get() ?? cc.instantiate(prefab);
    node.color = color;
    node.opacity = 255;
    node.scale = scale;
    node.angle = 0;
    node.setPosition(at.x, at.y);
    node.parent = parent;
    return node;
  }

  public give(node: cc.Node): void {
    this.pool.put(node);
  }

  /** Makes nodes ahead of time. */
  public reserve(prefab: cc.Prefab | null, count: number): void {
    if (prefab === null) {
      return;
    }
    for (let i = this.pool.size(); i < count; i++) {
      this.pool.put(cc.instantiate(prefab));
    }
  }

  public clear(): void {
    this.pool.clear();
  }
}

/**
 * What a burn looks like besides the tiles disappearing: sparks, rocket trails, shock waves and
 * flashes. Everything is drawn in the coordinates of this node, which the board keeps in step
 * with its tile layer. Nothing here affects the game: the effects only decorate a turn that has
 * already been resolved, so their randomness is plain Math.random.
 */
@ccclass
export class BurnEffects extends cc.Component {
  @property({ type: cc.Prefab, tooltip: 'A soft dot of light: flashes and the heads of rockets' })
  private sparkPrefab: cc.Prefab | null = null;

  @property({ type: cc.Prefab, tooltip: 'One shard of a burst tile: a small solid sprite' })
  private shardPrefab: cc.Prefab | null = null;

  @property({
    type: cc.SpriteFrame,
    tooltip: 'A plain white frame; beams and flashes are stretched from it',
  })
  private glowFrame: cc.SpriteFrame | null = null;

  @property({
    type: cc.SpriteFrame,
    tooltip: 'A soft dot of light; the halo of a beam is stretched from it',
  })
  private softFrame: cc.SpriteFrame | null = null;

  private readonly rings: Ring[] = [];
  private readonly sparks = new NodeSupply();
  private readonly shards = new NodeSupply();
  /** Solid pieces under, light over them: each kind in a layer of its own is drawn in one go. */
  private solidLayer: cc.Node | null = null;
  private lightLayer: cc.Node | null = null;

  /** A tile bursts: a flash of light and a handful of shards in its color. */
  public burst(at: Point, color: cc.Color, shardCount: number): void {
    const flash = this.sparks.take(this.sparkPrefab, this.lights(), at, cc.Color.WHITE, 1);
    cc.tween(flash)
      .to(BURST_FLASH_TIME, { scale: BURST_FLASH_SCALE, opacity: 0 }, { easing: 'quadOut' })
      .call(() => this.sparks.give(flash))
      .start();

    const highlight = color.lerp(cc.Color.WHITE, SHARD_HIGHLIGHT);
    for (let i = 0; i < shardCount; i++) {
      const tint = i % 2 === 0 ? color : highlight;
      const shard = this.shards.take(
        this.shardPrefab,
        this.solids(),
        at,
        tint,
        0.7 + Math.random(),
      );
      const angle = Math.random() * Math.PI * 2;
      const reach = SHARD_MIN_REACH + Math.random() * (SHARD_MAX_REACH - SHARD_MIN_REACH);
      const time = SHARD_TIME * (0.7 + Math.random() * 0.6);
      shard.angle = Math.random() * 360;
      // Out along its own direction, a little up and then down: a short arc without any physics.
      cc.tween(shard)
        .parallel(
          cc.tween().by(time, { x: Math.cos(angle) * reach }, { easing: 'quadOut' }),
          cc
            .tween()
            .by(
              time * 0.35,
              { y: Math.sin(angle) * reach * 0.6 + SHARD_RISE },
              { easing: 'quadOut' },
            )
            .by(time * 0.65, { y: -SHARD_DROP }, { easing: 'quadIn' }),
          cc.tween().by(time, { angle: (Math.random() * 2 - 1) * SHARD_MAX_SPIN }),
          cc
            .tween()
            .delay(time * 0.5)
            .to(time * 0.5, { opacity: 0, scale: 0.2 }),
        )
        .call(() => this.shards.give(shard))
        .start();
    }
  }

  /**
   * A rocket trail: two heads fly from the point in opposite directions along a row or a
   * column and leave a bar of light, which then fades.
   *
   * @param reach how far each head flies
   * @param flightTime how long it takes them, so the trail keeps pace with the tiles burning
   */
  public beam(
    at: Point,
    reach: number,
    thickness: number,
    vertical: boolean,
    flightTime: number,
  ): void {
    const time = Math.max(flightTime, BEAM_MIN_GROW_TIME);
    this.growBar(this.softFrame, at, reach, thickness * BEAM_HALO, vertical, time);
    this.growBar(this.glowFrame, at, reach, thickness * BEAM_CORE, vertical, time);

    for (const direction of [-1, 1]) {
      const head = this.sparks.take(
        this.sparkPrefab,
        this.lights(),
        at,
        BEAM_COLOR,
        ROCKET_HEAD_SCALE,
      );
      const flight = vertical ? { y: direction * reach } : { x: direction * reach };
      cc.tween(head)
        .by(time, flight)
        .to(BEAM_FADE_TIME, { opacity: 0, scale: 0.3 })
        .call(() => this.sparks.give(head))
        .start();
    }
  }

  /** A bar of light that grows from its middle along a row or a column, then thins out and fades. */
  private growBar(
    frame: cc.SpriteFrame | null,
    at: Point,
    reach: number,
    thickness: number,
    vertical: boolean,
    time: number,
  ): void {
    const bar = this.glowNode(frame, BEAM_COLOR);
    bar.setPosition(at.x, at.y);
    bar.setContentSize(vertical ? thickness : reach * 2, vertical ? reach * 2 : thickness);
    if (vertical) {
      bar.scaleY = 0;
    } else {
      bar.scaleX = 0;
    }
    cc.tween(bar)
      .to(time, vertical ? { scaleY: 1 } : { scaleX: 1 })
      .to(BEAM_FADE_TIME, vertical ? { scaleX: 0, opacity: 0 } : { scaleY: 0, opacity: 0 })
      .call(() => bar.destroy())
      .start();
  }

  /** A shock wave: a ring that grows from the point to the given radius and thins out. */
  public ring(at: Point, radius: number, duration: number): void {
    const node = new cc.Node('Ring');
    node.setPosition(at.x, at.y);
    node.parent = this.lights();
    this.rings.push({ graphics: node.addComponent(cc.Graphics), radius, duration, elapsed: 0 });
  }

  /** A white flash over everything this node covers. */
  public flash(): void {
    const node = this.glowNode(this.glowFrame, cc.Color.WHITE);
    node.setContentSize(FLASH_SIZE, FLASH_SIZE);
    node.opacity = 0;
    cc.tween(node)
      .to(FLASH_IN_TIME, { opacity: FLASH_OPACITY })
      .to(FLASH_OUT_TIME, { opacity: 0 })
      .call(() => node.destroy())
      .start();
  }

  protected onLoad(): void {
    this.shards.reserve(this.shardPrefab, SHARDS_IN_RESERVE);
    this.sparks.reserve(this.sparkPrefab, SPARKS_IN_RESERVE);
    this.warmUpRings();
  }

  protected update(dt: number): void {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i] as Ring;
      ring.elapsed += dt;
      const progress = ring.elapsed / ring.duration;
      if (progress >= 1) {
        ring.graphics.node.destroy();
        this.rings.splice(i, 1);
      } else {
        this.drawRing(ring, progress);
      }
    }
  }

  protected onDestroy(): void {
    this.sparks.clear();
    this.shards.clear();
  }

  /** The wave starts fast and slows down, getting thinner and paler on the way. */
  private drawRing(ring: Ring, progress: number): void {
    const eased = 1 - (1 - progress) * (1 - progress);
    const graphics = ring.graphics;
    graphics.clear();
    graphics.lineWidth = RING_START_WIDTH + (RING_END_WIDTH - RING_START_WIDTH) * progress;
    graphics.strokeColor = cc.color(RING_COLOR.r, RING_COLOR.g, RING_COLOR.b, 255 * (1 - progress));
    graphics.circle(0, 0, Math.max(1, ring.radius * eased));
    graphics.stroke();
  }

  /**
   * The first ring ever drawn makes the engine compile the shader of vector graphics, which
   * takes a noticeable moment. A transparent ring pays that price while the scene is loading.
   */
  private warmUpRings(): void {
    const node = new cc.Node('WarmUp');
    node.parent = this.lights();
    const graphics = node.addComponent(cc.Graphics);
    graphics.strokeColor = cc.color(0, 0, 0, 0);
    graphics.circle(0, 0, 1);
    graphics.stroke();
    this.scheduleOnce(() => node.destroy(), 0.1);
  }

  private solids(): cc.Node {
    if (this.solidLayer === null) {
      this.solidLayer = this.addLayer('Solid');
    }
    return this.solidLayer;
  }

  private lights(): cc.Node {
    this.solids(); // the solid layer is created first, so the light is drawn over it
    if (this.lightLayer === null) {
      this.lightLayer = this.addLayer('Light');
    }
    return this.lightLayer;
  }

  private addLayer(name: string): cc.Node {
    const layer = new cc.Node(name);
    layer.parent = this.node;
    return layer;
  }

  /** A node that adds its light to whatever is under it; the caller sizes and animates it. */
  private glowNode(frame: cc.SpriteFrame | null, color: cc.Color): cc.Node {
    if (frame === null) {
      throw new Error('BurnEffects: a frame of the effects is not set in the scene');
    }
    const node = new cc.Node('Glow');
    const sprite = node.addComponent(cc.Sprite);
    sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = frame;
    sprite.srcBlendFactor = cc.macro.BlendFactor.SRC_ALPHA;
    sprite.dstBlendFactor = cc.macro.BlendFactor.ONE;
    node.color = color;
    node.parent = this.lights();
    return node;
  }
}
