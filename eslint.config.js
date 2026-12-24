import js from '@eslint/js'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'graphify-out/**', 'coverage/**', 'playwright-report/**', 'test-results/**', 'Librari/**', 'legacy/**', 'references/**'] },
  { files: ['src/**/*.ts', 'src/**/*.tsx', 'tests/**/*.ts', 'tests/**/*.tsx', 'vite.config.ts', 'playwright.config.ts'], extends: [js.configs.recommended, ...tseslint.configs.recommended] },
)

