import { describe, expect, it } from 'vitest';
import { coverPlacement } from '../../assets/scripts/view/CoverFit';

/** The background of the mockup: a 16:9 picture as high as the screen, shifted to the left. */
const PICTURE = { width: 3413, height: 1920 };
const DESIGNED_X = -351.5;

function placeIn(width: number, height: number): { scale: number; left: number; right: number } {
  const { scale, x } = coverPlacement(PICTURE, { width, height }, DESIGNED_X);
  const halfWidth = (PICTURE.width * scale) / 2;
  return { scale, left: x - halfWidth, right: x + halfWidth };
}

describe('covering the window with the background', () => {
  it('keeps the placement of the mockup on the portrait screen it was drawn for', () => {
    expect(coverPlacement(PICTURE, { width: 1080, height: 1920 }, DESIGNED_X)).toEqual({
      scale: 1,
      x: DESIGNED_X,
    });
  });

  it('slides towards the center in a wider window, so the right side is not left bare', () => {
    const { scale, left, right } = placeIn(3000, 1920);

    expect(scale).toBe(1);
    expect(right).toBe(1500);
    expect(left).toBeLessThan(-1500);
  });

  it('is exactly centered in a 16:9 window, which it fits edge to edge', () => {
    const { scale, left, right } = placeIn(PICTURE.width, 1920);

    expect(scale).toBe(1);
    expect(left).toBe(-PICTURE.width / 2);
    expect(right).toBe(PICTURE.width / 2);
  });

  it('grows to fill a window wider than the picture', () => {
    const { scale, left, right } = placeIn(4480, 1920);

    expect(scale).toBeCloseTo(4480 / PICTURE.width);
    expect(left).toBeCloseTo(-2240);
    expect(right).toBeCloseTo(2240);
  });

  it('grows to fill a screen taller than the picture', () => {
    const { scale, left, right } = placeIn(1080, 2340);

    expect(scale).toBeCloseTo(2340 / PICTURE.height);
    expect(left).toBeLessThanOrEqual(-540);
    expect(right).toBeGreaterThanOrEqual(540);
  });
});
