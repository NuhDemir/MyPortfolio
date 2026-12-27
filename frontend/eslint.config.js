import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

/** JSX'te kullanılan adları "kullanılıyor" sayar, tanımsız olanları hata verir. */
const jsxNames = {
  create: (context) => ({
    JSXOpeningElement(node) {
      let name = node.name
      while (name.type === 'JSXMemberExpression') name = name.object
      if (name.type !== 'JSXIdentifier' || (node.name === name && /^[a-z]/.test(name.name))) return
      if (context.sourceCode.markVariableAsUsed(name.name, node)) return
      context.report({ node, message: `'${name.name}' JSX içinde kullanılıyor ama tanımlı değil.` })
    },
  }),
}

export default [
  { ignores: ['dist', 'playwright-report', 'test-results'] },
  { files: ['*.config.js', 'scripts/**', 'netlify/**'], languageOptions: { globals: { ...globals.node, Netlify: 'readonly' } } },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      local: { rules: { 'jsx-names': jsxNames } },
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'local/jsx-names': 'error',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },

  // ── Architecture guard: core/ cannot import from features/ or app/ ─────
  {
    files: ['src/core/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          {
            group: ['@features/*'],
            message: 'core/ cannot import from features/. Use dependency inversion.',
          },
          {
            group: ['@app/*'],
            message: 'core/ cannot import from app/. App depends on core, not vice versa.',
          },
        ],
      }],
    },
  },

  // ── Architecture guard: shared/ cannot import from features/ or app/ ───
  {
    files: ['src/shared/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          {
            group: ['@features/*'],
            message: 'shared/ cannot import from features/. Keep shared layer pure.',
          },
          {
            group: ['@app/*'],
            message: 'shared/ cannot import from app/. App depends on shared, not vice versa.',
          },
        ],
      }],
    },
  },
]
