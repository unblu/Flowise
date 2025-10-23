import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { getStoragePath, getStorageType } from './storageUtils'
import * as path from 'path'
import * as fs from 'fs'

// Mock fs and path to avoid actual file system operations in most tests
vi.mock('fs')
vi.mock('./utils', () => ({
    getUserHome: vi.fn(() => '/home/user')
}))

describe('storageUtils', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        delete process.env.BLOB_STORAGE_PATH
        delete process.env.STORAGE_TYPE
    })

    afterEach(() => {
        delete process.env.BLOB_STORAGE_PATH
        delete process.env.STORAGE_TYPE
    })

    describe('getStorageType', () => {
        it('should return "local" when STORAGE_TYPE is not set', () => {
            expect(getStorageType()).toBe('local')
        })

        it('should return "s3" when STORAGE_TYPE is set to s3', () => {
            process.env.STORAGE_TYPE = 's3'
            expect(getStorageType()).toBe('s3')
        })

        it('should return "gcs" when STORAGE_TYPE is set to gcs', () => {
            process.env.STORAGE_TYPE = 'gcs'
            expect(getStorageType()).toBe('gcs')
        })

        it('should return the exact value from STORAGE_TYPE', () => {
            process.env.STORAGE_TYPE = 'custom-storage'
            expect(getStorageType()).toBe('custom-storage')
        })

        it('should handle empty string', () => {
            process.env.STORAGE_TYPE = ''
            expect(getStorageType()).toBe('local')
        })
    })

    describe('getStoragePath', () => {
        beforeEach(() => {
            vi.mocked(fs.existsSync).mockReturnValue(true)
        })

        it('should use BLOB_STORAGE_PATH when set', () => {
            process.env.BLOB_STORAGE_PATH = '/custom/storage/path'
            const result = getStoragePath()
            expect(result).toBe(path.join('/custom/storage/path'))
        })

        it('should use default path when BLOB_STORAGE_PATH is not set', () => {
            const result = getStoragePath()
            expect(result).toBe(path.join('/home/user', '.flowise', 'storage'))
        })

        it('should create directory if it does not exist', () => {
            vi.mocked(fs.existsSync).mockReturnValue(false)
            vi.mocked(fs.mkdirSync).mockImplementation(() => undefined)

            getStoragePath()

            expect(fs.mkdirSync).toHaveBeenCalledWith(path.join('/home/user', '.flowise', 'storage'), { recursive: true })
        })

        it('should not create directory if it already exists', () => {
            vi.mocked(fs.existsSync).mockReturnValue(true)

            getStoragePath()

            expect(fs.mkdirSync).not.toHaveBeenCalled()
        })

        it('should handle custom paths with trailing slashes', () => {
            process.env.BLOB_STORAGE_PATH = '/custom/path/'
            const result = getStoragePath()
            expect(result).toBe(path.join('/custom/path/'))
        })
    })
})
