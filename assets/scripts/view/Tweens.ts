/**
 * Starts the tween and resolves when it has run to its end, so animations can be awaited.
 *
 * The promise stays pending if the tween is stopped or its node is destroyed first: when a scene
 * goes away, nobody is left to wait for its animations.
 */
export function runTween(tween: cc.Tween): Promise<void> {
  return new Promise<void>((resolve) => {
    tween.call(resolve).start();
  });
}
