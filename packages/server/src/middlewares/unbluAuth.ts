import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { StatusCodes } from 'http-status-codes'
import { LoggedInUser } from '../unblu/Interface.Enterprise'
import logger from '../utils/logger'
import { UnbluUserProvisioningService } from '../unblu/services/unblu-user-provisioning.service'

/**
 * JWT payload structure expected from Unblu tokens
 * @property unbluAccountId - Account identifier (used as workspaceId and organizationId)
 * @property userId - Optional unique identifier for the user (falls back to unbluAccountId if not present)
 * @property isAdmin - Optional flag indicating admin privileges
 * @property email - Optional user email address
 * @property name - Optional user display name
 * @property permissions - Optional array of permission strings
 * @property exp - Standard JWT expiry claim
 * @property iat - Standard JWT issued-at claim
 */
export interface UnbluJwtPayload {
    unbluAccountId: string
    userId?: string
    isAdmin?: boolean
    email?: string
    name?: string
    permissions?: string[]
    exp?: number
    iat?: number
}

/**
 * Check if JWT signature verification is enabled via environment variable
 * When disabled (default), only decodes the JWT payload without verification
 * When enabled, performs full signature verification
 */
const isSignatureVerificationEnabled = (): boolean => {
    const enabled = process.env.UNBLU_JWT_VERIFY_SIGNATURE
    return enabled === 'true' || enabled === '1'
}

/**
 * Result type for authenticateUnbluJwt
 */
export interface UnbluAuthResult {
    success: boolean
    user?: LoggedInUser
    error?: string
    statusCode?: number
}

/**
 * Core authentication logic for Unblu JWT
 * Extracts and validates JWT, provisions user/org/workspace, returns LoggedInUser
 * Used by both the middleware and /auth/resolve endpoint
 */
export const authenticateUnbluJwt = async (req: Request): Promise<UnbluAuthResult> => {
    const authHeader = req.headers.authorization as string | undefined

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        logger.warn('[Unblu Auth] Missing or invalid Authorization header')
        return { success: false, error: 'Unauthorized: Missing or invalid Authorization header', statusCode: StatusCodes.UNAUTHORIZED }
    }

    const token = authHeader.substring(7) // Remove 'Bearer ' prefix

    try {
        let decoded: UnbluJwtPayload | null

        if (isSignatureVerificationEnabled()) {
            // Full signature verification mode
            const jwtSecret = process.env.UNBLU_JWT_SECRET || process.env.JWT_AUTH_TOKEN_SECRET

            if (!jwtSecret) {
                logger.error('[Unblu Auth] UNBLU_JWT_SECRET or JWT_AUTH_TOKEN_SECRET must be configured when signature verification is enabled')
                return { success: false, error: 'Server misconfiguration: JWT secret not configured', statusCode: StatusCodes.INTERNAL_SERVER_ERROR }
            }

            // Get JWT algorithm from environment variable (defaults to RS256 for Unblu)
            const jwtAlgorithm = (process.env.UNBLU_JWT_ALGORITHM || 'RS256') as jwt.Algorithm

            // Validate algorithm is in the allowed list (HMAC or RSA based)
            const allowedAlgorithms: jwt.Algorithm[] = ['HS256', 'HS384', 'HS512', 'RS256', 'RS384', 'RS512']
            if (!allowedAlgorithms.includes(jwtAlgorithm)) {
                logger.error(`[Unblu Auth] Invalid JWT algorithm configured: ${jwtAlgorithm}`)
                return { success: false, error: 'Server misconfiguration: Invalid JWT algorithm', statusCode: StatusCodes.INTERNAL_SERVER_ERROR }
            }

            // Get token max age from environment variable (defaults to 1 hour)
            const maxAge = process.env.UNBLU_JWT_MAX_AGE || '1h'

            // Verify and decode the JWT with algorithm whitelist and expiry validation
            decoded = jwt.verify(token, jwtSecret, {
                algorithms: [jwtAlgorithm],
                maxAge: maxAge
            }) as UnbluJwtPayload

            logger.debug('[Unblu Auth] JWT signature verification enabled and passed')
        } else {
            // Decode without verification (default mode)
            decoded = jwt.decode(token) as UnbluJwtPayload | null

            if (!decoded) {
                logger.warn('[Unblu Auth] Failed to decode JWT token')
                return { success: false, error: 'Unauthorized: Invalid token format', statusCode: StatusCodes.UNAUTHORIZED }
            }

            logger.debug('[Unblu Auth] JWT decoded without signature verification')
        }

        // Validate required field: unbluAccountId
        if (!decoded.unbluAccountId) {
            logger.warn('[Unblu Auth] JWT missing required field: unbluAccountId')
            return { success: false, error: 'Unauthorized: Invalid token payload', statusCode: StatusCodes.UNAUTHORIZED }
        }

        // Use unbluAccountId as fallback for userId if not present
        const userId = decoded.userId || decoded.unbluAccountId

        // Validate format to prevent injection attacks (alphanumeric, hyphens, underscores only)
        const idPattern = /^[a-zA-Z0-9_-]+$/
        if (!idPattern.test(userId) || !idPattern.test(decoded.unbluAccountId)) {
            logger.warn('[Unblu Auth] Invalid character in userId or unbluAccountId')
            return { success: false, error: 'Unauthorized: Invalid token payload', statusCode: StatusCodes.UNAUTHORIZED }
        }

        // Validate length to prevent excessively long IDs
        if (userId.length > 255 || decoded.unbluAccountId.length > 255) {
            logger.warn('[Unblu Auth] userId or unbluAccountId exceeds maximum length')
            return { success: false, error: 'Unauthorized: Invalid token payload', statusCode: StatusCodes.UNAUTHORIZED }
        }

        // Auto-provision User, Organization, Workspace if they don't exist
        const provisioningService = new UnbluUserProvisioningService()
        const provisioningResult = await provisioningService.provisionOrGetUser({
            unbluAccountId: decoded.unbluAccountId,
            userId: decoded.userId,
            email: decoded.email,
            name: decoded.name,
            isAdmin: decoded.isAdmin
        })

        // Create a complete LoggedInUser object
        const loggedInUser: LoggedInUser = {
            id: provisioningResult.user.id,
            email: provisioningResult.user.email,
            name: provisioningResult.user.name,
            roleId: provisioningResult.ownerRole.id,
            activeOrganizationId: provisioningResult.organization.id,
            activeOrganizationSubscriptionId: '',
            activeOrganizationCustomerId: '',
            activeOrganizationProductId: '',
            isOrganizationAdmin: decoded.isAdmin || false,
            activeWorkspaceId: provisioningResult.workspace.id,
            activeWorkspace: provisioningResult.workspace.name,
            assignedWorkspaces: [
                {
                    id: provisioningResult.workspace.id,
                    name: provisioningResult.workspace.name,
                    role: decoded.isAdmin ? 'admin' : 'user',
                    organizationId: provisioningResult.organization.id
                }
            ],
            isApiKeyValidated: true,
            permissions: decoded.permissions || [],
            features: {
                'feat:workspaces': 'true',
                'feat:roles': 'true',
                'feat:logs': 'true',
                'feat:evaluations': 'true'
            },
            isUnbluAuth: true
        }

        logger.debug(`[Unblu Auth] Authenticated user: ${provisioningResult.user.id}, workspace: ${provisioningResult.workspace.id}`)
        return { success: true, user: loggedInUser }

    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            logger.warn('[Unblu Auth] JWT token expired')
            return { success: false, error: 'Unauthorized: Token expired', statusCode: StatusCodes.UNAUTHORIZED }
        } else if (error instanceof jwt.JsonWebTokenError) {
            logger.warn(`[Unblu Auth] JWT verification failed: ${error.message}`)
            return { success: false, error: 'Unauthorized: Invalid token', statusCode: StatusCodes.UNAUTHORIZED }
        } else {
            logger.error({ err: error }, '[Unblu Auth] Unexpected error during authentication')
            return { success: false, error: 'Internal server error', statusCode: StatusCodes.INTERNAL_SERVER_ERROR }
        }
    }
}

/**
 * Middleware to handle Unblu JWT-based identity propagation
 * This middleware:
 * 1. Extracts JWT from Authorization header
 * 2. Decodes the JWT (optionally verifies signature if UNBLU_JWT_VERIFY_SIGNATURE is enabled)
 * 3. Auto-provisions User, Organization, Workspace if they don't exist
 * 4. Sets user context (userId, unbluAccountId) in the request
 * 5. Uses unbluAccountId as both workspaceId and organizationId
 */
export const unbluAuthMiddleware = async (req: Request, res: Response, next: NextFunction) => {
    const result = await authenticateUnbluJwt(req)

    if (!result.success) {
        return res.status(result.statusCode || StatusCodes.UNAUTHORIZED).json({ error: result.error })
    }

    // Set the user in the request object
    req.user = result.user
    next()
}

/**
 * Check if Unblu auth is enabled via environment variable
 */
export const isUnbluAuthEnabled = (): boolean => {
    const enabled = process.env.UNBLU_AUTH_ENABLED
    return enabled === 'true' || enabled === '1'
}

/**
 * Check if the request has a JWT cookie token
 * Used for fallback authentication logic
 */
export const hasJwtCookie = (req: Request): boolean => {
    return !!(req.cookies && req.cookies['token'])
}

/**
 * Check if the request has an Unblu Bearer token in the Authorization header
 * Used for fallback authentication logic
 */
export const hasUnbluBearerToken = (req: Request): boolean => {
    const authHeader = req.headers.authorization as string | undefined
    return !!(authHeader && authHeader.startsWith('Bearer '))
}
