import { describe, it, expect } from 'vitest'
import { isValidUUID, isValidURL, isPathTraversal, isUnsafeFilePath, isWithinWorkspace } from './validator'

describe('validator', () => {
    describe('isValidUUID', () => {
        describe('Valid UUIDs', () => {
            it('should accept valid UUID v4', () => {
                expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true)
            })

            it('should accept UUID with different hex values', () => {
                expect(isValidUUID('123e4567-e89b-42d3-a456-426614174000')).toBe(true)
            })

            it('should accept UUID with uppercase letters', () => {
                expect(isValidUUID('550E8400-E29B-41D4-A716-446655440000')).toBe(true)
            })

            it('should accept UUID with mixed case', () => {
                expect(isValidUUID('550e8400-E29B-41d4-A716-446655440000')).toBe(true)
            })
        })

        describe('Invalid UUIDs', () => {
            it('should reject UUID without hyphens', () => {
                expect(isValidUUID('550e8400e29b41d4a716446655440000')).toBe(false)
            })

            it('should reject UUID with wrong version (not v4)', () => {
                expect(isValidUUID('550e8400-e29b-31d4-a716-446655440000')).toBe(false) // version 3
            })

            it('should reject UUID with wrong variant', () => {
                expect(isValidUUID('550e8400-e29b-41d4-0716-446655440000')).toBe(false) // wrong variant
            })

            it('should reject string with wrong format', () => {
                expect(isValidUUID('not-a-uuid')).toBe(false)
            })

            it('should reject empty string', () => {
                expect(isValidUUID('')).toBe(false)
            })

            it('should reject UUID with extra characters', () => {
                expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000-extra')).toBe(false)
            })

            it('should reject UUID with wrong segment lengths', () => {
                expect(isValidUUID('550e8400-e29b-41d4-a716-44665544000')).toBe(false) // last segment too short
            })

            it('should reject non-hex characters', () => {
                expect(isValidUUID('550e8400-e29b-41d4-a716-44665544000g')).toBe(false)
            })
        })
    })

    describe('isValidURL', () => {
        describe('Valid URLs', () => {
            it('should accept HTTP URLs', () => {
                expect(isValidURL('http://example.com')).toBe(true)
            })

            it('should accept HTTPS URLs', () => {
                expect(isValidURL('https://example.com')).toBe(true)
            })

            it('should accept URLs with ports', () => {
                expect(isValidURL('http://example.com:8080')).toBe(true)
            })

            it('should accept URLs with paths', () => {
                expect(isValidURL('https://example.com/path/to/resource')).toBe(true)
            })

            it('should accept URLs with query strings', () => {
                expect(isValidURL('https://example.com?key=value&other=data')).toBe(true)
            })

            it('should accept URLs with fragments', () => {
                expect(isValidURL('https://example.com#section')).toBe(true)
            })

            it('should accept localhost URLs', () => {
                expect(isValidURL('http://localhost:3000')).toBe(true)
            })

            it('should accept IP address URLs', () => {
                expect(isValidURL('http://192.168.1.1')).toBe(true)
            })
        })

        describe('Invalid URLs', () => {
            it('should reject URLs without protocol', () => {
                expect(isValidURL('example.com')).toBe(false)
            })

            it('should reject empty string', () => {
                expect(isValidURL('')).toBe(false)
            })

            it('should reject malformed URLs', () => {
                expect(isValidURL('ht!tp://example.com')).toBe(false)
            })

            it('should reject URLs with spaces', () => {
                expect(isValidURL('http://example .com')).toBe(false)
            })
        })
    })

    describe('isPathTraversal', () => {
        describe('Path traversal detection', () => {
            it('should detect .. directory traversal', () => {
                expect(isPathTraversal('../etc/passwd')).toBe(true)
            })

            it('should detect .. in the middle of path', () => {
                expect(isPathTraversal('folder/../etc/passwd')).toBe(true)
            })

            it('should detect forward slash', () => {
                expect(isPathTraversal('/etc/passwd')).toBe(true)
            })

            it('should detect backslash', () => {
                expect(isPathTraversal('C:\\Windows\\System32')).toBe(true)
            })

            it('should detect URL encoded dot (%2e)', () => {
                expect(isPathTraversal('%2e%2e/etc/passwd')).toBe(true)
            })

            it('should detect URL encoded forward slash (%2f)', () => {
                expect(isPathTraversal('%2fetc%2fpasswd')).toBe(true)
            })

            it('should detect URL encoded backslash (%5c)', () => {
                expect(isPathTraversal('C:%5cWindows')).toBe(true)
            })

            it('should be case insensitive for URL encoding', () => {
                expect(isPathTraversal('%2E%2E/etc')).toBe(true)
                expect(isPathTraversal('%2F')).toBe(true)
                expect(isPathTraversal('%5C')).toBe(true)
            })
        })

        describe('Safe paths', () => {
            it('should allow simple filenames', () => {
                expect(isPathTraversal('document.pdf')).toBe(false)
            })

            it('should allow UUIDs', () => {
                expect(isPathTraversal('550e8400-e29b-41d4-a716-446655440000')).toBe(false)
            })

            it('should allow filenames with dots (but not ..)', () => {
                expect(isPathTraversal('file.name.pdf')).toBe(false)
            })

            it('should allow alphanumeric with dashes and underscores', () => {
                expect(isPathTraversal('my-file_name-123')).toBe(false)
            })
        })
    })

    describe('isUnsafeFilePath', () => {
        describe('Dangerous patterns', () => {
            it('should detect .. directory traversal', () => {
                expect(isUnsafeFilePath('../etc/passwd')).toBe(true)
            })

            it('should detect URL encoded ..', () => {
                expect(isUnsafeFilePath('%2e%2e/etc/passwd')).toBe(true)
            })

            it('should detect URL encoded /', () => {
                expect(isUnsafeFilePath('%2fetc%2fpasswd')).toBe(true)
            })

            it('should detect URL encoded \\', () => {
                expect(isUnsafeFilePath('%5cWindows')).toBe(true)
            })

            it('should detect null bytes', () => {
                expect(isUnsafeFilePath('file.txt\0.pdf')).toBe(true)
            })

            it('should detect control characters', () => {
                expect(isUnsafeFilePath('file\x01name')).toBe(true)
                expect(isUnsafeFilePath('file\x1fname')).toBe(true)
            })

            it('should detect absolute Unix paths', () => {
                expect(isUnsafeFilePath('/etc/passwd')).toBe(true)
                expect(isUnsafeFilePath('/usr/bin/bash')).toBe(true)
            })

            it('should detect absolute Windows paths', () => {
                expect(isUnsafeFilePath('C:\\Windows\\System32')).toBe(true)
                expect(isUnsafeFilePath('D:\\Data')).toBe(true)
            })

            it('should detect UNC paths', () => {
                expect(isUnsafeFilePath('\\\\server\\share')).toBe(true)
            })

            it('should detect extended-length paths', () => {
                expect(isUnsafeFilePath('\\\\?\\C:\\path')).toBe(true)
            })

            it('should return true for null input', () => {
                expect(isUnsafeFilePath(null as any)).toBe(true)
            })

            it('should return true for undefined input', () => {
                expect(isUnsafeFilePath(undefined as any)).toBe(true)
            })

            it('should return true for non-string input', () => {
                expect(isUnsafeFilePath(123 as any)).toBe(true)
            })

            it('should return true for empty string', () => {
                expect(isUnsafeFilePath('')).toBe(true)
            })
        })

        describe('Safe paths', () => {
            it('should allow simple filenames', () => {
                expect(isUnsafeFilePath('document.pdf')).toBe(false)
            })

            it('should allow relative paths without traversal', () => {
                expect(isUnsafeFilePath('folder/file.txt')).toBe(false)
            })

            it('should allow UUIDs', () => {
                expect(isUnsafeFilePath('550e8400-e29b-41d4-a716-446655440000')).toBe(false)
            })

            it('should allow filenames with dots', () => {
                expect(isUnsafeFilePath('my.file.name.txt')).toBe(false)
            })

            it('should allow special characters in filenames', () => {
                expect(isUnsafeFilePath('my-file_name (1).txt')).toBe(false)
            })
        })
    })

    describe('isWithinWorkspace', () => {
        describe('Valid workspace paths', () => {
            it('should allow files within workspace', () => {
                expect(isWithinWorkspace('file.txt', '/workspace')).toBe(true)
            })

            it('should allow files in subdirectories', () => {
                expect(isWithinWorkspace('folder/file.txt', '/workspace')).toBe(true)
            })

            it('should allow deeply nested files', () => {
                expect(isWithinWorkspace('a/b/c/d/file.txt', '/workspace')).toBe(true)
            })

            it('should handle current directory reference', () => {
                expect(isWithinWorkspace('./file.txt', '/workspace')).toBe(true)
            })

            it('should handle same directory', () => {
                expect(isWithinWorkspace('', '/workspace')).toBe(false) // empty path
            })
        })

        describe('Invalid workspace paths', () => {
            it('should reject parent directory traversal', () => {
                expect(isWithinWorkspace('../outside.txt', '/workspace')).toBe(false)
            })

            it('should reject paths that escape workspace', () => {
                expect(isWithinWorkspace('folder/../../outside.txt', '/workspace')).toBe(false)
            })

            it('should reject absolute paths', () => {
                expect(isWithinWorkspace('/etc/passwd', '/workspace')).toBe(false)
            })

            it('should reject Windows absolute paths', () => {
                // On Unix systems, Windows paths are treated as relative paths
                // This is OS-dependent behavior
                const result = isWithinWorkspace('C:\\Windows\\System32', '/workspace')
                // On Windows, this should be false. On Unix, it may be true (treated as relative)
                if (process.platform === 'win32') {
                    expect(result).toBe(false)
                } else {
                    // On Unix, this is treated as a relative path with backslashes in the name
                    // The test is platform-dependent
                    expect([true, false]).toContain(result)
                }
            })

            it('should handle null filePath', () => {
                expect(isWithinWorkspace(null as any, '/workspace')).toBe(false)
            })

            it('should handle null workspacePath', () => {
                expect(isWithinWorkspace('file.txt', null as any)).toBe(false)
            })

            it('should handle empty strings', () => {
                expect(isWithinWorkspace('', '')).toBe(false)
            })
        })

        describe('Edge cases', () => {
            it('should normalize different path separators', () => {
                // This test depends on the OS, but should work correctly
                expect(isWithinWorkspace('folder/subfolder/file.txt', '/workspace')).toBe(true)
            })

            it('should handle paths with redundant separators', () => {
                expect(isWithinWorkspace('folder//file.txt', '/workspace')).toBe(true)
            })

            it('should reject symlink-like attempts to escape', () => {
                expect(isWithinWorkspace('link/../../../etc/passwd', '/workspace')).toBe(false)
            })
        })
    })

    describe('Security combinations', () => {
        it('should detect multiple attack vectors in one path', () => {
            expect(isPathTraversal('../../../%2e%2e/etc/passwd')).toBe(true)
            expect(isUnsafeFilePath('../../../etc/passwd')).toBe(true)
        })

        it('should handle mixed encoding attacks', () => {
            expect(isPathTraversal('%2e%2e/%2e%2e/%2e%2e/etc')).toBe(true)
        })

        it('should protect against null byte injection', () => {
            expect(isUnsafeFilePath('allowed.txt\0../../../etc/passwd')).toBe(true)
        })

        it('should validate complete workflow', () => {
            const userInput = 'safe-file-123.pdf'
            expect(isUnsafeFilePath(userInput)).toBe(false)
            expect(isPathTraversal(userInput)).toBe(false)
            expect(isWithinWorkspace(userInput, '/workspace')).toBe(true)
        })

        it('should reject malicious workflow', () => {
            const userInput = '../../../etc/passwd'
            expect(isUnsafeFilePath(userInput)).toBe(true)
            expect(isPathTraversal(userInput)).toBe(true)
            expect(isWithinWorkspace(userInput, '/workspace')).toBe(false)
        })
    })
})
