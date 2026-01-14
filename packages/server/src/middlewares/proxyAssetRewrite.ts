import { Request, Response, NextFunction } from 'express'
import logger from '../utils/logger'

/**
 * Static file patterns that should be rewritten to root paths.
 * These are the standard Vite/React build output patterns.
 */
export const STATIC_FILE_PATTERNS = ['/assets/', '/favicon.ico', '/manifest.json', '/logo192.png', '/logo512.png']

/**
 * API path pattern for rewriting nested API paths to root.
 */
export const API_PATH_PATTERN = '/api/'

/**
 * Normalize a path by removing consecutive slashes.
 * e.g., /api/v1//chatflows → /api/v1/chatflows
 *
 * @param path - The path to normalize
 * @returns The normalized path with single slashes
 */
export const normalizeSlashes = (path: string): string => {
    return path.replace(/\/+/g, '/')
}

/**
 * Check if proxy asset path rewrite is enabled via environment variable.
 * When enabled, nested asset paths are rewritten to root paths.
 * e.g., /proxy-path/v2/canvas/assets/index.js → /assets/index.js
 */
export const isProxyAssetRewriteEnabled = (): boolean => {
    return process.env.PROXY_ASSET_PATH_REWRITE === 'true'
}

/**
 * Check if proxy API path rewrite is enabled via environment variable.
 * When enabled, nested API paths are rewritten to root paths.
 * e.g., /proxy-path/api/v1/settings → /api/v1/settings
 */
export const isProxyApiRewriteEnabled = (): boolean => {
    return process.env.PROXY_API_PATH_REWRITE === 'true'
}

/**
 * Rewrite a path if it contains a static file pattern at a nested location.
 * Returns the rewritten path or null if no rewrite is needed.
 *
 * @param path - The original request path
 * @param patterns - Array of static file patterns to match
 * @returns The rewritten path or null if no rewrite needed
 */
export const rewriteAssetPath = (path: string, patterns: string[] = STATIC_FILE_PATTERNS): string | null => {
    for (const pattern of patterns) {
        const patternIndex = path.indexOf(pattern)
        if (patternIndex > 0) {
            // Found pattern at a nested location (not at root)
            return path.substring(patternIndex)
        }
    }
    return null
}

/**
 * Rewrite an API path if it contains /api/ at a nested location.
 * Returns the rewritten path or null if no rewrite is needed.
 *
 * @param path - The original request path
 * @returns The rewritten path or null if no rewrite needed
 */
export const rewriteApiPath = (path: string): string | null => {
    const patternIndex = path.indexOf(API_PATH_PATTERN)
    if (patternIndex > 0) {
        // Found /api/ at a nested location (not at root)
        return path.substring(patternIndex)
    }
    return null
}

/**
 * Express middleware for rewriting nested asset paths to root paths.
 * This is useful when the UI is served through a reverse proxy that adds path prefixes.
 *
 * Example:
 * - Request: /aria-ui/v2/agentcanvas/assets/index.js
 * - Rewritten to: /assets/index.js
 *
 * Also normalizes double slashes: /assets//file.js → /assets/file.js
 *
 * Enable by setting PROXY_ASSET_PATH_REWRITE=true in environment.
 */
export const proxyAssetRewriteMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const originalPath = req.path
    let rewrittenPath = rewriteAssetPath(originalPath)

    if (rewrittenPath) {
        rewrittenPath = normalizeSlashes(rewrittenPath)
        req.url = rewrittenPath
        logger.debug(`[Asset Rewrite] ${originalPath} → ${req.url}`)
    }

    next()
}

/**
 * Express middleware for rewriting nested API paths to root paths.
 * This is useful when API requests come through a reverse proxy that adds path prefixes.
 *
 * Example:
 * - Request: /aria-ui/api/v1/settings
 * - Rewritten to: /api/v1/settings
 *
 * Also normalizes double slashes: /api/v1//chatflows → /api/v1/chatflows
 *
 * Enable by setting PROXY_API_PATH_REWRITE=true in environment.
 */
export const proxyApiRewriteMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const originalPath = req.path
    let rewrittenPath = rewriteApiPath(originalPath)

    if (rewrittenPath) {
        rewrittenPath = normalizeSlashes(rewrittenPath)
        req.url = rewrittenPath
        logger.debug(`[API Rewrite] ${originalPath} → ${req.url}`)
    }

    next()
}
