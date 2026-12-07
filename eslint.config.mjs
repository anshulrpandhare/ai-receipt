import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['bin/*.js', 'test/*.ts'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports' },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'http', message: 'Network modules are strictly forbidden.' },
            { name: 'https', message: 'Network modules are strictly forbidden.' },
            { name: 'http2', message: 'Network modules are strictly forbidden.' },
            { name: 'net', message: 'Network modules are strictly forbidden.' },
            { name: 'tls', message: 'Network modules are strictly forbidden.' },
            { name: 'dgram', message: 'Network modules are strictly forbidden.' },
            { name: 'dns', message: 'Network modules are strictly forbidden.' },
            { name: 'node:http', message: 'Network modules are strictly forbidden.' },
            { name: 'node:https', message: 'Network modules are strictly forbidden.' },
            { name: 'node:http2', message: 'Network modules are strictly forbidden.' },
            { name: 'node:net', message: 'Network modules are strictly forbidden.' },
            { name: 'node:tls', message: 'Network modules are strictly forbidden.' },
            { name: 'node:dgram', message: 'Network modules are strictly forbidden.' },
            { name: 'node:dns', message: 'Network modules are strictly forbidden.' },
          ],
        },
      ],
    },
  },
  {
    files: ['bin/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
      },
    },
  },
  {
    files: ['test/*.ts'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    ignores: ['dist/', 'node_modules/', 'coverage/', 'fixtures/', 'demo-output/', 'scripts/'],
  }
);
