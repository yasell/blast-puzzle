import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

const ENGINE_GLOBALS = ['cc', 'CC_EDITOR', 'CC_DEBUG', 'window', 'document', 'console'];

export default defineConfig([
  globalIgnores([
    'node_modules/',
    'library/',
    'temp/',
    'local/',
    'build/',
    'coverage/',
    '.cache/',
    'settings/',
    'packages/',
    'creator.d.ts',
  ]),

  js.configs.recommended,
  tseslint.configs.strict,
  tseslint.configs.stylistic,

  {
    rules: {
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always'],
      'no-console': 'error',
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        { accessibility: 'explicit', overrides: { constructors: 'no-public' } },
      ],
      '@typescript-eslint/explicit-function-return-type': ['error', { allowExpressions: true }],
      // `readonly T[]` needs TypeScript 3.4; the generic form parses on any compiler.
      '@typescript-eslint/array-type': ['error', { default: 'array', readonly: 'generic' }],
    },
  },

  {
    // The Cocos Creator 2.4 editor transpiles every script on its own, so constructs that need
    // whole-program knowledge either break at runtime or are not supported at all.
    files: ['assets/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSEnumDeclaration[const=true]',
          message: 'const enums are not inlined by a per-file transpiler; use a union of literals.',
        },
        {
          selector: 'ExportAllDeclaration',
          message:
            'Re-exports hide the real module; import from the file that declares the symbol.',
        },
        {
          selector: 'TSModuleDeclaration',
          message: 'Namespaces cannot be compiled by the Cocos Creator 2.4 editor.',
        },
      ],
      // To read the default values of properties, the engine constructs a component once while
      // its script is still loading. A class or a constant declared further down the file does
      // not exist yet at that moment, even though the same code works later in the game.
      '@typescript-eslint/no-use-before-define': [
        'error',
        { functions: false, classes: true, variables: true },
      ],
    },
  },

  {
    // Layering: core and app are plain TypeScript and must run without the engine.
    files: ['assets/scripts/core/**/*.ts', 'assets/scripts/app/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...ENGINE_GLOBALS.map((name) => ({
          name,
          message: 'core/ and app/ must stay engine-independent; move this to view/.',
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/view/**'], message: 'app/ and core/ must not depend on view/.' },
          ],
        },
      ],
    },
  },
  {
    files: ['assets/scripts/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/view/**', '**/app/**'],
              message: 'core/ must not depend on app/ or view/.',
            },
          ],
        },
      ],
    },
  },

  {
    files: ['tools/**/*.ts'],
    rules: { 'no-console': 'off' },
  },

  prettier,
]);
