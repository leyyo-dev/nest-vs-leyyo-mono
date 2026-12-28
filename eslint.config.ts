import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import jsdoc from 'eslint-plugin-jsdoc';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import leyyo from '@leyyo/cli-eslint';

const NATIVE_ERROR =
  '/^(Error|TypeError|RangeError|SyntaxError|ReferenceError|EvalError|URIError|AggregateError)$/';
const PLAIN_VALUE = ':matches(Literal, TemplateLiteral, ObjectExpression, ArrayExpression)';
const NEW_NATIVE_ERROR = {
  selector: `:matches(NewExpression, CallExpression)[callee.name=${NATIVE_ERROR}]`,
  message: 'Never create native errors; use DeveloperError or an error class of @leyyo/core.',
};
const ERROR_RULES = [
  {
    selector: `:matches(ClassDeclaration, ClassExpression)[superClass.name=${NATIVE_ERROR}]`,
    message: 'Extend BaseError or an HTTP error class of @leyyo/core, never a native error.',
  },
  {
    selector: `ThrowStatement > ${PLAIN_VALUE}`,
    message: 'Throw an error of @leyyo/core, never a plain value.',
  },
  {
    selector: `CallExpression[callee.object.name='Promise'][callee.property.name='reject'] > ${PLAIN_VALUE}`,
    message: 'Reject with an error of @leyyo/core, never a plain value.',
  },
];
// A $test method may call others, and a package registers its resets with testResets.register(...).
const TEST_ONLY_CALL = {
  selector: [
    'CallExpression[callee.property.name=/^\\$test/]',
    ':not(',
    'MethodDefinition[key.name=/^\\$test/] CallExpression,',
    'Property[key.name=/^\\$test/] CallExpression,',
    "CallExpression[callee.object.name='testResets'][callee.property.name='register'] CallExpression",
    ')',
  ].join(''),
  message: 'Only tests call $test methods.',
};
const ASSERT_MESSAGE = 'node:assert throws native errors; only tests use it.';

export default defineConfig(
  {
    ignores: [
      '**/dist/',
      '**/dist-bundle/',
      '**/dist-split/',
      '**/coverage/',
      '**/src/assets/',
      '**/node_modules/',
      '**/commands/',
      '**/.run-*/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      // Rules that need type information use the nearest tsconfig.json.
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Type imports with `import type`; together with verbatimModuleSyntax this keeps the output explicit.
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/no-import-type-side-effects': 'error',
      // Catches missing cases in switches over unions and enums.
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // In a decorator-based platform, empty classes that carry decorators (e.g. @Injectable) are legitimate.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      // No native errors (the leyyo `err` rule).
      'no-restricted-syntax': ['error', NEW_NATIVE_ERROR, TEST_ONLY_CALL, ...ERROR_RULES],
      'no-restricted-imports': [
        'error',
        ...['assert', 'assert/strict', 'node:assert', 'node:assert/strict'].map((name) => ({
          name,
          message: ASSERT_MESSAGE,
        })),
      ],
    },
  },
  {
    // Public API documentation: every exported declaration of app sources needs JSDoc; a sample of
    // several applications keeps each in a folder of its own (`workspaces/05-nest-pitfalls/nest`).
    files: ['workspaces/*/src/**/*.ts', 'workspaces/*/*/src/**/*.ts'],
    ...jsdoc.configs['flat/recommended-typescript-error'],
    rules: {
      ...jsdoc.configs['flat/recommended-typescript-error'].rules,
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: {
            FunctionDeclaration: true,
            ClassDeclaration: true,
            MethodDefinition: true,
            ArrowFunctionExpression: true,
          },
          contexts: [
            'TSInterfaceDeclaration',
            'TSTypeAliasDeclaration',
            'TSEnumDeclaration',
            'ExportNamedDeclaration > VariableDeclaration',
          ],
          checkConstructors: false,
        },
      ],
      // Types come from TypeScript; @param/@returns are written only where they add information.
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
    },
  },
  {
    // The records of the @Lazy() classes, written by `leyyo extract` and never edited by hand.
    files: ['**/src/leyyo/gen/lazy.ts', '**/src/leyyo/gen/isolated.ts'],
    rules: { 'jsdoc/require-jsdoc': 'off' },
  },
  {
    // NestJS applications run on legacy decorators with type metadata: a class used only as the
    // type of a constructor parameter is still a value there, so its import must stay a value.
    files: ['workspaces/*/nest/src/**/*.ts'],
    languageOptions: {
      parserOptions: { experimentalDecorators: true, emitDecoratorMetadata: true },
    },
  },
  {
    files: ['**/test/**/*.ts'],
    ...vitest.configs.recommended,
  },
  {
    // Tests and the testing entry points may create native errors (standing in for third-party
    // code) and call $test methods.
    files: ['**/test/**/*.ts', '**/src/testing/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...ERROR_RULES],
      'no-restricted-imports': 'off',
    },
  },
  {
    // Every it/test title starts with its id (`[server-t1290] ...`); a describe carries none.
    files: ['**/test/**/*.ts'],
    rules: {
      // Tests assert with node:assert and testMatch of @leyyo/core/testing (the leyyo `tst` rule).
      'vitest/expect-expect': [
        'error',
        {
          assertFunctionNames: [
            'assert',
            'assert.*',
            'testMatch.*',
            'testKit.assert*',
            'expectTypeOf',
          ],
        },
      ],
      'vitest/consistent-test-it': ['error', { fn: 'test', withinDescribe: 'test' }],
      'vitest/valid-title': [
        'error',
        {
          mustMatch: {
            describe: ['^[^[]', 'A describe title carries no id'],
            it: ['^\\[[a-z0-9]+-t\\d+\\] ', 'Start the title with its id, e.g. [server-t1290]'],
            test: ['^\\[[a-z0-9]+-t\\d+\\] ', 'Start the title with its id, e.g. [server-t1290]'],
          },
        },
      ],
    },
  },
  {
    // Config files work with loosely typed external libraries.
    files: ['**/*.config.ts', 'vitest.shared.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
    },
  },
  {
    // Every decorator of a class or a member on its own line above it (cli-672), on the Leyyo side
    // only: the NestJS side stays as NestJS writes it.
    files: ['workspaces/*/leyyo/**/*.ts'],
    plugins: { leyyo },
    rules: { 'leyyo/decorator-own-line': 'error' },
  },
  // Leyyo's own lint rules on the Leyyo applications, as `leyyo new` sets them up (nvl-1071). The
  // layout and naming rules are off: the scenario apps keep the layout their line counts were
  // measured on; the rules about behaviour stay on.
  ...[leyyo.configs.recommended].flat().map((c) => ({
    ...c,
    files: ['workspaces/**/leyyo/**/*.ts'],
  })),
  {
    files: ['workspaces/**/leyyo/**/*.ts'],
    rules: {
      'leyyo/file-name': 'off',
      'leyyo/one-namespace': 'off',
      'leyyo/config-folder': 'off',
      'leyyo/fqn-short-form': 'off',
      'leyyo/prefer-fqn-of': 'off',
      'leyyo/max-endpoints': 'off',
    },
  },
  {
    // Mistake 2 of workspaces/mistakes on purpose; its test reads this finding (nvl-t107).
    files: ['workspaces/mistakes/leyyo/src/assets/unbuilt/wrong-target/*.ts'],
    rules: { 'leyyo/decorator-target': 'off' },
  },
  prettier,
);
