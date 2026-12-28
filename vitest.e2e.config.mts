import { defineConfig } from 'vitest/config';

/**
 * Plays the build in real browsers. Not a part of `npm run check`: only the Cocos editor can
 * make a build, and CI does not have the editor.
 */
export default defineConfig({
  test: {
    include: ['e2e/**/*.test.ts'],
    // The animations run at their real speed, so a whole game takes about a quarter of a minute.
    testTimeout: 90_000,
    // Every scenario starts a browser of its own. A busy machine makes the taps late, and a late
    // tap does not notice that the game was not ready for it.
    maxConcurrency: 2,
  },
});
