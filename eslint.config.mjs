import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'prefer-const': 'error',
      // Bug prevention: catch missing switch cases, invalid await, redundant return await
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/await-thenable': 'error',
      'no-return-await': 'error',
      // Complexity guardrails: flag extreme hotspots (known tech debt is marked
      // with per-function eslint-disable comments; new hotspots now fail CI)
      'complexity': ['error', 40],
      'max-depth': ['error', 5]
    }
  },
  {
    files: ['src/test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      // 测试中的 mock/stub 广泛使用 as any 属于惯例，不强制约束
      '@typescript-eslint/no-explicit-any': 'off'
    }
  },
  {
    ignores: ['out/', 'node_modules/', '*.js', '*.cjs']
  }
);
