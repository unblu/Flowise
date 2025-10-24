import { defineConfig } from 'vitest/config'
import swc from 'unplugin-swc'
import { resolve } from 'path'

export default defineConfig({
    plugins: [
        swc.vite({
            jsc: {
                parser: {
                    syntax: 'typescript',
                    decorators: true
                },
                transform: {
                    legacyDecorator: true,
                    decoratorMetadata: true // For TypeORM
                },
                target: 'es2021'
            }
        })
    ],
    test: {
        globals: true,
        environment: 'node',
        include: ['test/**/*.test.ts'],
        exclude: ['node_modules', 'dist'],
        testTimeout: 360000, // 6 minutes (like Jest)
        hookTimeout: 360000,
        setupFiles: ['./test/setup/vitestSetup.ts'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html']
        }
    },
    resolve: {
        alias: {
            '@': resolve(__dirname, './src')
        }
    }
})
