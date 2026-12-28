import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // Everything that runs without the engine: the rules, the scenario and the plain
      // arithmetic of the view. Components that need Cocos are checked in the browser: see e2e/.
      include: [
        'assets/scripts/core/**/*.ts',
        'assets/scripts/app/**/*.ts',
        'assets/scripts/view/{BoardLayout,BurnChoreography,CoverFit,LaunchOptions,Texts}.ts',
      ],
      reporter: ['text', 'html'],
      thresholds: { statements: 98, branches: 95, functions: 100, lines: 98 },
    },
  },
});
