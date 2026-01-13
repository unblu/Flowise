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
        include: ['test/index.test.ts'],
        exclude: ['node_modules', 'dist'],
        testTimeout: 360000, // 6 minutes (like Jest)
        hookTimeout: 360000,
        pool: 'forks', // Use forks instead of threads to avoid channel closed errors
        setupFiles: ['./test/setup/vitestSetup.ts'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html']
        },
        // Set environment variables for tests
        env: {
            NODE_ENV: 'test',
            DATABASE_TYPE: 'sqlite',
            DATABASE_PATH: ':memory:',
            FLOWISE_SECRETKEY_OVERWRITE: 'test-secret-key-min-32-characters-long'
        }
    },
    resolve: {
        alias: {
            '@': resolve(__dirname, './src')
        }
    }
})
