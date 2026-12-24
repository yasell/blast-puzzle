import path from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Runs the same tests against the scripts compiled the way the Cocos editor compiles them
 * (tools/emit-es5.ts): every import of assets/scripts is redirected to the ES5 output.
 */
export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^(?:\.\.\/)+assets\/scripts\//,
        replacement: `${path.resolve('.cache', 'es5')}/`,
      },
    ],
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
