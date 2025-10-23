import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { SecureFileStore } from './SecureFileStore'
import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'

describe('SecureFileStore', () => {
    let tempDir: string
    let secureStore: SecureFileStore

    beforeEach(() => {
        // Create a temporary directory for testing
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secure-file-store-test-'))
    })

    afterEach(() => {
        // Clean up temporary directory
        if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true })
        }
    })

    describe('constructor', () => {
        it('should create instance with valid config', () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            expect(store).toBeInstanceOf(SecureFileStore)
        })

        it('should throw error for non-absolute workspace path', () => {
            expect(() => {
                new SecureFileStore({
                    workspacePath: 'relative/path'
                })
            }).toThrow('Workspace path must be an absolute path')
        })

        it('should throw error for non-existent workspace directory', () => {
            const nonExistentPath = path.join(tempDir, 'does-not-exist')
            expect(() => {
                new SecureFileStore({
                    workspacePath: nonExistentPath
                })
            }).toThrow('Workspace directory does not exist')
        })

        it('should apply default configuration values', () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            const config = store.getConfig()
            expect(config.enforceWorkspaceBoundaries).toBe(true)
            expect(config.maxFileSize).toBe(10 * 1024 * 1024) // 10MB
            expect(config.blockedExtensions).toContain('.exe')
        })

        it('should accept custom configuration', () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                enforceWorkspaceBoundaries: false,
                maxFileSize: 5000,
                allowedExtensions: ['.txt', '.json'],
                blockedExtensions: ['.xyz']
            })
            const config = store.getConfig()
            expect(config.enforceWorkspaceBoundaries).toBe(false)
            expect(config.maxFileSize).toBe(5000)
            expect(config.allowedExtensions).toEqual(['.txt', '.json'])
            expect(config.blockedExtensions).toEqual(['.xyz'])
        })
    })

    describe('writeFile and readFile', () => {
        beforeEach(() => {
            secureStore = new SecureFileStore({
                workspacePath: tempDir
            })
        })

        it('should write and read a file successfully', async () => {
            const content = 'test content'
            await secureStore.writeFile('test.txt', content)
            const readContent = await secureStore.readFile('test.txt')
            expect(readContent).toBe(content)
        })

        it('should create nested directories when writing', async () => {
            const content = 'nested content'
            await secureStore.writeFile('dir1/dir2/test.txt', content)
            const readContent = await secureStore.readFile('dir1/dir2/test.txt')
            expect(readContent).toBe(content)
        })

        it('should handle JSON content', async () => {
            const jsonData = { name: 'test', value: 123 }
            const content = JSON.stringify(jsonData)
            await secureStore.writeFile('data.json', content)
            const readContent = await secureStore.readFile('data.json')
            expect(JSON.parse(readContent)).toEqual(jsonData)
        })

        it('should reject file with blocked extension', async () => {
            await expect(
                secureStore.writeFile('malicious.exe', 'content')
            ).rejects.toThrow('File extension not allowed')
        })

        it('should enforce allowed extensions when specified', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                allowedExtensions: ['.txt']
            })
            await expect(
                store.writeFile('file.json', 'content')
            ).rejects.toThrow('File extension not in allowed list')
        })

        it('should allow file with allowed extension', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                allowedExtensions: ['.txt', '.json']
            })
            await expect(
                store.writeFile('file.txt', 'content')
            ).resolves.not.toThrow()
        })

        it('should reject file exceeding max size', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                maxFileSize: 100 // 100 bytes
            })
            const largeContent = 'x'.repeat(200)
            await expect(
                store.writeFile('large.txt', largeContent)
            ).rejects.toThrow('File size exceeds maximum allowed size')
        })

        it('should reject unsafe file paths with traversal', async () => {
            await expect(
                secureStore.writeFile('../outside.txt', 'content')
            ).rejects.toThrow('Unsafe file path detected')
        })

        it('should reject file paths with null bytes', async () => {
            await expect(
                secureStore.writeFile('file\x00.txt', 'content')
            ).rejects.toThrow('Unsafe file path detected')
        })

        it('should handle empty file content', async () => {
            await secureStore.writeFile('empty.txt', '')
            const content = await secureStore.readFile('empty.txt')
            expect(content).toBe('')
        })
    })

    describe('workspace boundary enforcement', () => {
        it('should reject absolute paths outside workspace', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                enforceWorkspaceBoundaries: true
            })
            const outsidePath = '/tmp/outside.txt'
            await expect(
                store.writeFile(outsidePath, 'content')
            ).rejects.toThrow('Unsafe file path detected')
        })

        it('should allow relative paths within workspace', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                enforceWorkspaceBoundaries: true
            })
            // Relative paths within workspace should work
            await expect(
                store.writeFile('subdir/file.txt', 'content')
            ).resolves.not.toThrow()
        })
    })

    describe('getConfig', () => {
        it('should return configuration', () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                maxFileSize: 5000
            })
            const config = store.getConfig()
            expect(config.workspacePath).toBe(tempDir)
            expect(config.maxFileSize).toBe(5000)
        })

        it('should return immutable copy of config', () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            const config1 = store.getConfig()
            const config2 = store.getConfig()
            expect(config1).not.toBe(config2) // Different objects
            expect(config1).toEqual(config2) // Same values
        })
    })

    describe('createUnsecure', () => {
        it('should create unsecure instance with current directory', () => {
            const store = SecureFileStore.createUnsecure()
            const config = store.getConfig()
            expect(config.enforceWorkspaceBoundaries).toBe(false)
            expect(config.maxFileSize).toBe(50 * 1024 * 1024) // 50MB
            expect(config.blockedExtensions).toEqual([])
        })

        it('should create unsecure instance with custom path', () => {
            const store = SecureFileStore.createUnsecure(tempDir)
            const config = store.getConfig()
            expect(config.workspacePath).toBe(tempDir)
            expect(config.enforceWorkspaceBoundaries).toBe(false)
        })

        it('should allow blocked extensions in unsecure mode', async () => {
            const store = SecureFileStore.createUnsecure(tempDir)
            // Should not throw even though .exe is normally blocked
            await expect(
                store.writeFile('program.exe', 'content')
            ).resolves.not.toThrow()
        })
    })

    describe('error handling', () => {
        it('should handle read error gracefully', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            await expect(
                store.readFile('nonexistent.txt')
            ).rejects.toThrow('Failed to read file')
        })

        it('should mask file path in error messages', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            try {
                await store.readFile('nonexistent.txt')
                expect.fail('Should have thrown error')
            } catch (error: any) {
                expect(error.message).not.toContain(tempDir)
                expect(error.message).toContain('nonexistent.txt')
            }
        })
    })

    describe('lc_namespace', () => {
        it('should have correct namespace', () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            expect(store.lc_namespace).toEqual(['flowise', 'components', 'stores', 'file'])
        })
    })

    describe('edge cases', () => {
        it('should handle file with no extension', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir,
                allowedExtensions: [] // Empty means all allowed
            })
            await expect(
                store.writeFile('README', 'content')
            ).resolves.not.toThrow()
        })

        it('should handle file with multiple dots', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            await expect(
                store.writeFile('file.test.txt', 'content')
            ).resolves.not.toThrow()
        })

        it('should be case-insensitive for extensions', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            await expect(
                store.writeFile('file.EXE', 'content')
            ).rejects.toThrow('File extension not allowed')
        })

        it('should handle unicode file content', async () => {
            const store = new SecureFileStore({
                workspacePath: tempDir
            })
            const content = '你好世界 🌍 Привет мир'
            await store.writeFile('unicode.txt', content)
            const readContent = await store.readFile('unicode.txt')
            expect(readContent).toBe(content)
        })
    })
})
