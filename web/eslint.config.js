import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(globalIgnores(['coverage', 'src/lib/api-types.ts']), js.configs.recommended, {
  files: ['**/*.{ts,tsx}'],
  extends: [tseslint.configs.strictTypeChecked, reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.strict],
  languageOptions: { parserOptions: { projectService: true } },
  // The accessibility rules check these like the elements they render.
  settings: {
    'jsx-a11y': {
      components: {
        Button: 'button',
        Dialog: 'dialog',
        Input: 'input',
        Label: 'label',
        NativeSelect: 'select',
        RadioGroupItem: 'input',
        Textarea: 'textarea',
      },
    },
  },
  rules: {
    '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    // Allow `onClick={() => save()}`.
    '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    // An `as` needs a disable comment with a reason.
    '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
    'no-restricted-syntax': [
      'error',
      { selector: 'JSXAttribute[name.name="style"]', message: 'The security policy blocks style attributes.' },
    ],
  },
});
