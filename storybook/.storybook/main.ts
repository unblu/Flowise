import type { StorybookConfig } from '@storybook/react-vite'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const config: StorybookConfig = {
    stories: ['../stories/**/*.stories.@(ts|tsx)'],
    addons: ['@storybook/addon-docs', '@storybook/addon-themes'],
    framework: '@storybook/react-vite',
    viteFinal: async (config) => {
        config.resolve = config.resolve || {}
        config.resolve.alias = {
            ...config.resolve.alias,
            '@': resolve(__dirname, '../../packages/ui/src'),
            // CodeMirror Aliase (aus packages/ui/vite.config.ts)
            '@codemirror/state': resolve(__dirname, '../../node_modules/@codemirror/state'),
            '@codemirror/view': resolve(__dirname, '../../node_modules/@codemirror/view'),
            '@codemirror/language': resolve(__dirname, '../../node_modules/@codemirror/language'),
            '@codemirror/lang-javascript': resolve(__dirname, '../../node_modules/@codemirror/lang-javascript'),
            '@codemirror/lang-json': resolve(__dirname, '../../node_modules/@codemirror/lang-json'),
            '@uiw/react-codemirror': resolve(__dirname, '../../node_modules/@uiw/react-codemirror'),
            '@uiw/codemirror-theme-vscode': resolve(__dirname, '../../node_modules/@uiw/codemirror-theme-vscode'),
            '@uiw/codemirror-theme-sublime': resolve(__dirname, '../../node_modules/@uiw/codemirror-theme-sublime'),
            '@lezer/common': resolve(__dirname, '../../node_modules/@lezer/common'),
            '@lezer/highlight': resolve(__dirname, '../../node_modules/@lezer/highlight')
        }
        return config
    }
}

export default config
