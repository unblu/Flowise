import { Request, Response, NextFunction } from 'express'
import {
    isProxyAssetRewriteEnabled,
    isProxyApiRewriteEnabled,
    rewriteAssetPath,
    rewriteApiPath,
    proxyAssetRewriteMiddleware,
    proxyApiRewriteMiddleware,
    normalizeSlashes,
    STATIC_FILE_PATTERNS,
    API_PATH_PATTERN
} from '../../src/middlewares/proxyAssetRewrite'

// Mock logger to avoid console output during tests
vi.mock('../../src/utils/logger', () => ({
    default: {
        warn: vi.fn(),
        error: vi.fn(),
        debug: vi.fn(),
        info: vi.fn()
    }
}))

// Helper to create mock request
const createMockRequest = (path: string): Partial<Request> => ({
    path,
    url: path
})

// Helper to create mock response
const createMockResponse = (): Partial<Response> => {
    const res: Partial<Response> = {}
    res.status = vi.fn().mockReturnValue(res)
    res.json = vi.fn().mockReturnValue(res)
    return res
}

// Helper to create mock next function
const createMockNext = (): NextFunction => vi.fn()

export function proxyAssetRewriteMiddlewareTest() {
    describe('Proxy Asset Rewrite Middleware', () => {
        const originalEnv = process.env

        beforeEach(() => {
            vi.resetModules()
            process.env = { ...originalEnv }
            delete process.env.PROXY_ASSET_PATH_REWRITE
        })

        afterAll(() => {
            process.env = originalEnv
        })

        describe('isProxyAssetRewriteEnabled', () => {
            it('should return false when PROXY_ASSET_PATH_REWRITE is not set', () => {
                delete process.env.PROXY_ASSET_PATH_REWRITE
                expect(isProxyAssetRewriteEnabled()).toBe(false)
            })

            it('should return false when PROXY_ASSET_PATH_REWRITE is "false"', () => {
                process.env.PROXY_ASSET_PATH_REWRITE = 'false'
                expect(isProxyAssetRewriteEnabled()).toBe(false)
            })

            it('should return true when PROXY_ASSET_PATH_REWRITE is "true"', () => {
                process.env.PROXY_ASSET_PATH_REWRITE = 'true'
                expect(isProxyAssetRewriteEnabled()).toBe(true)
            })

            it('should return false when PROXY_ASSET_PATH_REWRITE is "1"', () => {
                // Only "true" is accepted, not "1"
                process.env.PROXY_ASSET_PATH_REWRITE = '1'
                expect(isProxyAssetRewriteEnabled()).toBe(false)
            })
        })

        describe('STATIC_FILE_PATTERNS', () => {
            it('should contain expected patterns', () => {
                expect(STATIC_FILE_PATTERNS).toContain('/assets/')
                expect(STATIC_FILE_PATTERNS).toContain('/favicon.ico')
                expect(STATIC_FILE_PATTERNS).toContain('/manifest.json')
                expect(STATIC_FILE_PATTERNS).toContain('/logo192.png')
                expect(STATIC_FILE_PATTERNS).toContain('/logo512.png')
            })
        })

        describe('rewriteAssetPath', () => {
            describe('assets directory', () => {
                it('should rewrite nested /assets/ path to root', () => {
                    const result = rewriteAssetPath('/aria-ui/v2/agentcanvas/assets/index.js')
                    expect(result).toBe('/assets/index.js')
                })

                it('should rewrite deeply nested /assets/ path', () => {
                    const result = rewriteAssetPath('/proxy/path/with/many/levels/assets/css/style.css')
                    expect(result).toBe('/assets/css/style.css')
                })

                it('should not rewrite /assets/ at root', () => {
                    const result = rewriteAssetPath('/assets/index.js')
                    expect(result).toBeNull()
                })

                it('should handle /assets/ with query parameters', () => {
                    const result = rewriteAssetPath('/aria-ui/v2/assets/index.js?v=123')
                    expect(result).toBe('/assets/index.js?v=123')
                })
            })

            describe('favicon.ico', () => {
                it('should rewrite nested /favicon.ico path', () => {
                    const result = rewriteAssetPath('/aria-ui/v2/agentcanvas/favicon.ico')
                    expect(result).toBe('/favicon.ico')
                })

                it('should not rewrite /favicon.ico at root', () => {
                    const result = rewriteAssetPath('/favicon.ico')
                    expect(result).toBeNull()
                })
            })

            describe('manifest.json', () => {
                it('should rewrite nested /manifest.json path', () => {
                    const result = rewriteAssetPath('/aria-ui/v2/agentcanvas/manifest.json')
                    expect(result).toBe('/manifest.json')
                })

                it('should not rewrite /manifest.json at root', () => {
                    const result = rewriteAssetPath('/manifest.json')
                    expect(result).toBeNull()
                })
            })

            describe('logo files', () => {
                it('should rewrite nested /logo192.png path', () => {
                    const result = rewriteAssetPath('/aria-ui/v2/agentcanvas/logo192.png')
                    expect(result).toBe('/logo192.png')
                })

                it('should rewrite nested /logo512.png path', () => {
                    const result = rewriteAssetPath('/aria-ui/v2/agentcanvas/logo512.png')
                    expect(result).toBe('/logo512.png')
                })
            })

            describe('non-matching paths', () => {
                it('should return null for API paths', () => {
                    const result = rewriteAssetPath('/api/v1/chatflows')
                    expect(result).toBeNull()
                })

                it('should return null for non-static paths', () => {
                    const result = rewriteAssetPath('/aria-ui/v2/agentcanvas/abc123')
                    expect(result).toBeNull()
                })

                it('should return null for root path', () => {
                    const result = rewriteAssetPath('/')
                    expect(result).toBeNull()
                })

                it('should return null for empty path', () => {
                    const result = rewriteAssetPath('')
                    expect(result).toBeNull()
                })
            })

            describe('custom patterns', () => {
                it('should work with custom patterns', () => {
                    const customPatterns = ['/custom/', '/static/']
                    const result = rewriteAssetPath('/proxy/path/custom/file.js', customPatterns)
                    expect(result).toBe('/custom/file.js')
                })

                it('should match first pattern found', () => {
                    const customPatterns = ['/first/', '/second/']
                    const result = rewriteAssetPath('/proxy/first/and/second/file.js', customPatterns)
                    expect(result).toBe('/first/and/second/file.js')
                })
            })
        })

        describe('proxyAssetRewriteMiddleware', () => {
            it('should rewrite nested asset path and call next', () => {
                const req = createMockRequest('/aria-ui/v2/agentcanvas/assets/index.js')
                const res = createMockResponse()
                const next = createMockNext()

                proxyAssetRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/assets/index.js')
                expect(next).toHaveBeenCalled()
            })

            it('should rewrite nested favicon.ico and call next', () => {
                const req = createMockRequest('/aria-ui/v2/agentcanvas/favicon.ico')
                const res = createMockResponse()
                const next = createMockNext()

                proxyAssetRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/favicon.ico')
                expect(next).toHaveBeenCalled()
            })

            it('should not modify root asset path and call next', () => {
                const req = createMockRequest('/assets/index.js')
                const res = createMockResponse()
                const next = createMockNext()

                proxyAssetRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/assets/index.js')
                expect(next).toHaveBeenCalled()
            })

            it('should not modify API paths and call next', () => {
                const req = createMockRequest('/api/v1/chatflows')
                const res = createMockResponse()
                const next = createMockNext()

                proxyAssetRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/api/v1/chatflows')
                expect(next).toHaveBeenCalled()
            })

            it('should not modify non-matching paths and call next', () => {
                const req = createMockRequest('/aria-ui/v2/agentcanvas/abc123')
                const res = createMockResponse()
                const next = createMockNext()

                proxyAssetRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/aria-ui/v2/agentcanvas/abc123')
                expect(next).toHaveBeenCalled()
            })

            it('should always call next regardless of rewrite', () => {
                const paths = [
                    '/aria-ui/v2/assets/index.js',
                    '/assets/index.js',
                    '/api/v1/chatflows',
                    '/',
                    '/random/path'
                ]

                for (const path of paths) {
                    const req = createMockRequest(path)
                    const res = createMockResponse()
                    const next = createMockNext()

                    proxyAssetRewriteMiddleware(req as Request, res as Response, next)

                    expect(next).toHaveBeenCalled()
                }
            })
        })

        describe('Real-world proxy scenarios', () => {
            it('should handle Unblu proxy path pattern', () => {
                // Unblu serves UI under /aria-ui/v2/agentcanvas/{conversationId}
                const paths = [
                    { input: '/aria-ui/v2/agentcanvas/assets/index-DxYz123.js', expected: '/assets/index-DxYz123.js' },
                    { input: '/aria-ui/v2/agentcanvas/assets/index-AbCd456.css', expected: '/assets/index-AbCd456.css' },
                    { input: '/aria-ui/v2/agentcanvas/favicon.ico', expected: '/favicon.ico' },
                    { input: '/aria-ui/v2/agentcanvas/manifest.json', expected: '/manifest.json' }
                ]

                for (const { input, expected } of paths) {
                    const result = rewriteAssetPath(input)
                    expect(result).toBe(expected)
                }
            })

            it('should handle dynamic conversation IDs in path', () => {
                const conversationIds = ['abc123', 'xyz-789', 'conv_456', 'UPPER123']

                for (const id of conversationIds) {
                    const path = `/aria-ui/v2/agentcanvas/${id}/assets/main.js`
                    const result = rewriteAssetPath(path)
                    expect(result).toBe('/assets/main.js')
                }
            })

            it('should handle Vite chunked asset names', () => {
                const viteAssets = [
                    '/proxy/assets/index-BxK3mN2p.js',
                    '/proxy/assets/vendor-CdE4fG5h.js',
                    '/proxy/assets/style-IjK6lM7n.css',
                    '/proxy/assets/@mui-OpQ8rS9t.js'
                ]

                for (const path of viteAssets) {
                    const result = rewriteAssetPath(path)
                    expect(result).toMatch(/^\/assets\//)
                }
            })
        })

        describe('normalizeSlashes', () => {
            it('should remove consecutive slashes', () => {
                expect(normalizeSlashes('/api/v1//chatflows')).toBe('/api/v1/chatflows')
            })

            it('should handle multiple consecutive slashes', () => {
                expect(normalizeSlashes('/api///v1////chatflows')).toBe('/api/v1/chatflows')
            })

            it('should not modify paths with single slashes', () => {
                expect(normalizeSlashes('/api/v1/chatflows')).toBe('/api/v1/chatflows')
            })

            it('should handle empty string', () => {
                expect(normalizeSlashes('')).toBe('')
            })

            it('should handle root path', () => {
                expect(normalizeSlashes('/')).toBe('/')
            })

            it('should handle double slash at start', () => {
                expect(normalizeSlashes('//api/v1/chatflows')).toBe('/api/v1/chatflows')
            })

            it('should handle double slash at end', () => {
                expect(normalizeSlashes('/api/v1/chatflows//')).toBe('/api/v1/chatflows/')
            })
        })

        describe('proxyAssetRewriteMiddleware with double slashes', () => {
            it('should normalize double slashes in rewritten path', () => {
                const req = createMockRequest('/aria-ui//v2//assets//index.js')
                const res = createMockResponse()
                const next = createMockNext()

                proxyAssetRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/assets/index.js')
                expect(next).toHaveBeenCalled()
            })
        })
    })
}

export function proxyApiRewriteMiddlewareTest() {
    describe('Proxy API Rewrite Middleware', () => {
        const originalEnv = process.env

        beforeEach(() => {
            vi.resetModules()
            process.env = { ...originalEnv }
            delete process.env.PROXY_API_PATH_REWRITE
        })

        afterAll(() => {
            process.env = originalEnv
        })

        describe('isProxyApiRewriteEnabled', () => {
            it('should return false when PROXY_API_PATH_REWRITE is not set', () => {
                delete process.env.PROXY_API_PATH_REWRITE
                expect(isProxyApiRewriteEnabled()).toBe(false)
            })

            it('should return false when PROXY_API_PATH_REWRITE is "false"', () => {
                process.env.PROXY_API_PATH_REWRITE = 'false'
                expect(isProxyApiRewriteEnabled()).toBe(false)
            })

            it('should return true when PROXY_API_PATH_REWRITE is "true"', () => {
                process.env.PROXY_API_PATH_REWRITE = 'true'
                expect(isProxyApiRewriteEnabled()).toBe(true)
            })

            it('should return false when PROXY_API_PATH_REWRITE is "1"', () => {
                // Only "true" is accepted, not "1"
                process.env.PROXY_API_PATH_REWRITE = '1'
                expect(isProxyApiRewriteEnabled()).toBe(false)
            })
        })

        describe('API_PATH_PATTERN', () => {
            it('should be /api/', () => {
                expect(API_PATH_PATTERN).toBe('/api/')
            })
        })

        describe('rewriteApiPath', () => {
            it('should rewrite nested /api/ path to root', () => {
                const result = rewriteApiPath('/aria-ui/v2/agentcanvas/api/v1/settings')
                expect(result).toBe('/api/v1/settings')
            })

            it('should rewrite deeply nested /api/ path', () => {
                const result = rewriteApiPath('/proxy/path/with/many/levels/api/v1/chatflows')
                expect(result).toBe('/api/v1/chatflows')
            })

            it('should not rewrite /api/ at root', () => {
                const result = rewriteApiPath('/api/v1/settings')
                expect(result).toBeNull()
            })

            it('should handle /api/ with query parameters', () => {
                const result = rewriteApiPath('/aria-ui/api/v1/chatflows?page=1&limit=10')
                expect(result).toBe('/api/v1/chatflows?page=1&limit=10')
            })

            it('should return null for non-API paths', () => {
                const result = rewriteApiPath('/aria-ui/v2/agentcanvas/assets/index.js')
                expect(result).toBeNull()
            })

            it('should return null for root path', () => {
                const result = rewriteApiPath('/')
                expect(result).toBeNull()
            })

            it('should return null for empty path', () => {
                const result = rewriteApiPath('')
                expect(result).toBeNull()
            })

            it('should handle /api/ without trailing content', () => {
                const result = rewriteApiPath('/proxy/api/')
                expect(result).toBe('/api/')
            })
        })

        describe('proxyApiRewriteMiddleware', () => {
            it('should rewrite nested API path and call next', () => {
                const req = createMockRequest('/aria-ui/v2/agentcanvas/api/v1/settings')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/api/v1/settings')
                expect(next).toHaveBeenCalled()
            })

            it('should rewrite nested API path with query parameters and call next', () => {
                const req = createMockRequest('/app/aria-ui/api/v1/chatflows?page=1')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/api/v1/chatflows?page=1')
                expect(next).toHaveBeenCalled()
            })

            it('should not modify root API path and call next', () => {
                const req = createMockRequest('/api/v1/settings')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/api/v1/settings')
                expect(next).toHaveBeenCalled()
            })

            it('should not modify asset paths and call next', () => {
                const req = createMockRequest('/aria-ui/v2/assets/index.js')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/aria-ui/v2/assets/index.js')
                expect(next).toHaveBeenCalled()
            })

            it('should not modify non-matching paths and call next', () => {
                const req = createMockRequest('/aria-ui/v2/agentcanvas/abc123')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/aria-ui/v2/agentcanvas/abc123')
                expect(next).toHaveBeenCalled()
            })

            it('should always call next regardless of rewrite', () => {
                const paths = [
                    '/aria-ui/api/v1/settings',
                    '/api/v1/settings',
                    '/assets/index.js',
                    '/',
                    '/random/path'
                ]

                for (const path of paths) {
                    const req = createMockRequest(path)
                    const res = createMockResponse()
                    const next = createMockNext()

                    proxyApiRewriteMiddleware(req as Request, res as Response, next)

                    expect(next).toHaveBeenCalled()
                }
            })
        })

        describe('Real-world Unblu proxy scenarios', () => {
            it('should handle Unblu proxy API path pattern', () => {
                // Unblu serves API under /app/aria-ui/api/v1/...
                const paths = [
                    { input: '/app/aria-ui/api/v1/settings', expected: '/api/v1/settings' },
                    { input: '/app/aria-ui/api/v1/chatflows', expected: '/api/v1/chatflows' },
                    { input: '/app/aria-ui/api/v1/node-icon/chatOpenAI', expected: '/api/v1/node-icon/chatOpenAI' },
                    { input: '/app/aria-ui/api/v1/predictions/abc123', expected: '/api/v1/predictions/abc123' }
                ]

                for (const { input, expected } of paths) {
                    const result = rewriteApiPath(input)
                    expect(result).toBe(expected)
                }
            })

            it('should handle various API versions', () => {
                const paths = [
                    { input: '/proxy/api/v1/settings', expected: '/api/v1/settings' },
                    { input: '/proxy/api/v2/settings', expected: '/api/v2/settings' },
                    { input: '/proxy/api/internal/health', expected: '/api/internal/health' }
                ]

                for (const { input, expected } of paths) {
                    const result = rewriteApiPath(input)
                    expect(result).toBe(expected)
                }
            })

            it('should handle complex query parameters', () => {
                const path = '/app/aria-ui/api/v1/chatflows?search=test&category=ai&page=1&limit=20'
                const result = rewriteApiPath(path)
                expect(result).toBe('/api/v1/chatflows?search=test&category=ai&page=1&limit=20')
            })
        })

        describe('proxyApiRewriteMiddleware with double slashes', () => {
            it('should normalize double slashes in rewritten API path', () => {
                const req = createMockRequest('/aria-ui//api//v1//chatflows')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/api/v1/chatflows')
                expect(next).toHaveBeenCalled()
            })

            it('should normalize double slashes between v1 and endpoint', () => {
                const req = createMockRequest('/proxy/api/v1//chatflows')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/api/v1/chatflows')
                expect(next).toHaveBeenCalled()
            })

            it('should handle multiple double slashes in API path', () => {
                const req = createMockRequest('/proxy//api///v1////chatflows')
                const res = createMockResponse()
                const next = createMockNext()

                proxyApiRewriteMiddleware(req as Request, res as Response, next)

                expect(req.url).toBe('/api/v1/chatflows')
                expect(next).toHaveBeenCalled()
            })
        })
    })
}
