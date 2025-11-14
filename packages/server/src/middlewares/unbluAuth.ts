import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { StatusCodes } from 'http-status-codes'
import { LoggedInUser } from '../enterprise/Interface.Enterprise'
import logger from '../utils/logger'

/**
 * JWT payload structure expected from Unblu tokens
 * @property userId - Unique identifier for the user
 * @property accountId - Account identifier (used as workspaceId and organizationId)
 * @property isAdmin - Optional flag indicating admin privileges
 * @property email - Optional user email address
 * @property name - Optional user display name
 * @property permissions - Optional array of permission strings
 */
export interface UnbluJwtPayload {
    userId: string
    accountId: string
    isAdmin?: boolean
    email?: string
    name?: string
    permissions?: string[]
}

/**
 * Middleware to handle Unblu JWT-based identity propagation
 * This middleware:
 * 1. Extracts JWT from Authorization header
 * 2. Validates the JWT
 * 3. Sets user context (userId, accountId) in the request
 * 4. Uses accountId as both workspaceId and organizationId
 */
export const unbluAuthMiddleware = (req: Request, res: Response, next: NextFunction) => {
    // Express.js normalizes headers to lowercase
    const authHeader = req.headers.authorization as string | undefined

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        logger.warn('[Unblu Auth] Missing or invalid Authorization header')
        return res.status(StatusCodes.UNAUTHORIZED).json({ error: 'Unauthorized: Missing or invalid Authorization header' })
    }

    const token = authHeader.substring(7) // Remove 'Bearer ' prefix

    try {
        // Get JWT secret from environment variable
        const jwtSecret = process.env.UNBLU_JWT_SECRET || process.env.JWT_AUTH_TOKEN_SECRET

        if (!jwtSecret) {
            logger.error('[Unblu Auth] UNBLU_JWT_SECRET or JWT_AUTH_TOKEN_SECRET must be configured')
            return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
                error: 'Server misconfiguration: JWT secret not configured'
            })
        }

        // Get JWT algorithm from environment variable (defaults to HS256 for security)
        const jwtAlgorithm = (process.env.UNBLU_JWT_ALGORITHM || 'HS256') as jwt.Algorithm

        // Validate algorithm is HMAC-based (prevent algorithm confusion attacks)
        const allowedAlgorithms: jwt.Algorithm[] = ['HS256', 'HS384', 'HS512']
        if (!allowedAlgorithms.includes(jwtAlgorithm)) {
            logger.error(`[Unblu Auth] Invalid JWT algorithm configured: ${jwtAlgorithm}`)
            return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
                error: 'Server misconfiguration: Invalid JWT algorithm'
            })
        }

        // Get token max age from environment variable (defaults to 1 hour)
        const maxAge = process.env.UNBLU_JWT_MAX_AGE || '1h'

        // Verify and decode the JWT with algorithm whitelist and expiry validation
        const decoded = jwt.verify(token, jwtSecret, {
            algorithms: [jwtAlgorithm],
            maxAge: maxAge
        }) as UnbluJwtPayload

        // Validate required fields
        if (!decoded.userId || !decoded.accountId) {
            logger.warn('[Unblu Auth] JWT missing required fields (userId or accountId)')
            return res.status(StatusCodes.UNAUTHORIZED).json({ error: 'Unauthorized: Invalid token payload' })
        }

        // Validate format to prevent injection attacks (alphanumeric, hyphens, underscores only)
        const idPattern = /^[a-zA-Z0-9_-]+$/
        if (!idPattern.test(decoded.userId) || !idPattern.test(decoded.accountId)) {
            logger.warn('[Unblu Auth] Invalid character in userId or accountId')
            return res.status(StatusCodes.UNAUTHORIZED).json({ error: 'Unauthorized: Invalid token payload' })
        }

        // Validate length to prevent excessively long IDs
        if (decoded.userId.length > 255 || decoded.accountId.length > 255) {
            logger.warn('[Unblu Auth] userId or accountId exceeds maximum length')
            return res.status(StatusCodes.UNAUTHORIZED).json({ error: 'Unauthorized: Invalid token payload' })
        }

        // Check if user is admin (optional, but recommended for Unblu requirement)
        // This can be enforced if needed
        // if (decoded.isAdmin !== true) {
        //     logger.warn(`[Unblu Auth] User ${decoded.userId} is not an admin`)
        //     return res.status(StatusCodes.FORBIDDEN).json({ error: 'Forbidden: Admin access required' })
        // }

        // Create a complete LoggedInUser object for the request context
        // Using accountId as both workspaceId and organizationId as per requirements
        const loggedInUser: LoggedInUser = {
            id: decoded.userId,
            email: decoded.email || '',
            name: decoded.name || decoded.userId,
            roleId: '', // Unblu auth doesn't use roleId, set to empty string
            activeOrganizationId: decoded.accountId,
            activeOrganizationSubscriptionId: '', // Not applicable for Unblu auth
            activeOrganizationCustomerId: '', // Not applicable for Unblu auth
            activeOrganizationProductId: '', // Not applicable for Unblu auth
            isOrganizationAdmin: decoded.isAdmin || false,
            activeWorkspaceId: decoded.accountId,
            activeWorkspace: decoded.accountId, // Use accountId as workspace name
            assignedWorkspaces: [
                {
                    id: decoded.accountId,
                    name: decoded.accountId,
                    role: decoded.isAdmin ? 'admin' : 'user',
                    organizationId: decoded.accountId
                }
            ],
            isApiKeyValidated: true,
            permissions: decoded.permissions || []
        }

        // Set the user in the request object
        req.user = loggedInUser

        logger.debug(`[Unblu Auth] Authenticated user: ${decoded.userId}, account: ${decoded.accountId}`)
        next()
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            logger.warn(`[Unblu Auth] JWT verification failed: ${error.message}`)
            return res.status(StatusCodes.UNAUTHORIZED).json({ error: 'Unauthorized: Invalid token' })
        } else if (error instanceof jwt.TokenExpiredError) {
            logger.warn('[Unblu Auth] JWT token expired')
            return res.status(StatusCodes.UNAUTHORIZED).json({ error: 'Unauthorized: Token expired' })
        } else {
            logger.error('[Unblu Auth] Unexpected error during authentication:', error)
            return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ error: 'Internal server error' })
        }
    }
}

/**
 * Check if Unblu auth is enabled via environment variable
 */
export const isUnbluAuthEnabled = (): boolean => {
    const enabled = process.env.UNBLU_AUTH_ENABLED
    return enabled === 'true' || enabled === '1'
}
