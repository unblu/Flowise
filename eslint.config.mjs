import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import markdown from 'eslint-plugin-markdown'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import unusedImports from 'eslint-plugin-unused-imports'
import prettierConfig from 'eslint-config-prettier'

export default [
    // Global ignores
    {
        ignores: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/package-lock.json']
    },

    // Base ESLint recommended config
    js.configs.recommended,

    // Main configuration
    {
        files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],

        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            parser: tseslint.parser,
            parserOptions: {
                ecmaFeatures: {
                    jsx: true
                }
            },
            globals: {
                // Node.js globals
                process: 'readonly',
                __dirname: 'readonly',
                __filename: 'readonly',
                Buffer: 'readonly',
                console: 'readonly',
                module: 'readonly',
                require: 'readonly',
                exports: 'writable',
                global: 'readonly',

                // Browser globals
                window: 'readonly',
                document: 'readonly',
                navigator: 'readonly',
                localStorage: 'readonly',
                sessionStorage: 'readonly',
                fetch: 'readonly',
                Blob: 'readonly',
                URL: 'readonly',
                FileReader: 'readonly',
                FormData: 'readonly',
                Headers: 'readonly',
                Request: 'readonly',
                Response: 'readonly',
                HTMLElement: 'readonly',
                Event: 'readonly',
                CustomEvent: 'readonly',

                // Common globals
                setTimeout: 'readonly',
                setInterval: 'readonly',
                clearTimeout: 'readonly',
                clearInterval: 'readonly',
                setImmediate: 'readonly',
                clearImmediate: 'readonly'
            }
        },

        plugins: {
            '@typescript-eslint': tseslint.plugin,
            react,
            'react-hooks': reactHooks,
            'jsx-a11y': jsxA11y,
            'unused-imports': unusedImports
        },

        settings: {
            react: {
                version: 'detect'
            }
        },

        rules: {
            // React rules
            'react/react-in-jsx-scope': 'off', // Not needed with new JSX transform
            'react/prop-types': 'off', // Using TypeScript for prop validation

            // TypeScript rules - all disabled for now, will be enabled later
            '@typescript-eslint/explicit-module-boundary-types': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-unused-vars': 'off',

            // Standard ESLint rules
            'no-unused-vars': 'off', // Using unused-imports plugin instead
            'no-undef': 'error', // Re-enabled: catch undefined variables
            'no-console': [process.env.CI ? 'error' : 'warn', { allow: ['warn', 'error', 'info'] }],

            // Unused imports plugin
            'unused-imports/no-unused-imports': 'warn',
            'unused-imports/no-unused-vars': [
                'warn',
                {
                    vars: 'all',
                    varsIgnorePattern: '^_',
                    args: 'after-used',
                    argsIgnorePattern: '^_'
                }
            ]
        }
    },

    // Markdown files
    {
        files: ['**/*.md'],
        plugins: {
            markdown
        },
        processor: 'markdown/markdown',
        rules: {
            ...markdown.configs.recommended.rules
        }
    },

    // Markdown code blocks
    {
        files: ['**/*.md/*.{js,jsx,ts,tsx}'],
        rules: {
            'no-console': 'off',
            'no-undef': 'off',
            'no-unused-vars': 'off',
            'unused-imports/no-unused-imports': 'off',
            'unused-imports/no-unused-vars': 'off'
        }
    },

    // Prettier config (disables conflicting rules)
    prettierConfig
]
