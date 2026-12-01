import babelParser from '@babel/eslint-parser';
import playwright from 'eslint-plugin-playwright';

export default [
    {
        ignores: [
            'node_modules/**',
            'playwright-report/**',
            'test-results/**',
            'tta-report/**',
        ],
    },
    {
        files: ['**/*.ts'],
        languageOptions: {
            parser: babelParser,
            parserOptions: {
                requireConfigFile: false,
                sourceType: 'module',
                babelOptions: {
                    parserOpts: {
                        plugins: ['typescript'],
                    },
                },
            },
        },
        plugins: {
            playwright,
        },
        rules: {
            eqeqeq: ['error', 'always'],
            'no-constant-condition': 'error',
            'no-debugger': 'error',
            'no-unreachable': 'error',
            'playwright/no-focused-test': 'error',
            'playwright/no-skipped-test': 'warn',
        },
    },
];
