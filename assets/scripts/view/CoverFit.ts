import { Size } from './Geometry';

export interface CoverPlacement {
  readonly scale: number;
  /** Horizontal position of the center of the picture, relative to the center of the area. */
  readonly x: number;
}

/**
 * Places a picture so that it fills the whole visible area, whatever the shape of the window.
 *
 * The picture keeps the size and the position the designer gave it for as long as that covers
 * the area. A wider area pulls it towards the center so that neither side is left bare, and an
 * area larger than the picture scales it up; it is never scaled down.
 *
 * @param picture size of the picture as designed
 * @param visible size of the visible area; both are centered vertically on the same point
 * @param designedX where the designer put the center of the picture
 */
export function coverPlacement(picture: Size, visible: Size, designedX: number): CoverPlacement {
  const scale = Math.max(1, visible.width / picture.width, visible.height / picture.height);
  const slack = (picture.width * scale - visible.width) / 2;
  return { scale, x: Math.max(-slack, Math.min(slack, designedX)) };
}
