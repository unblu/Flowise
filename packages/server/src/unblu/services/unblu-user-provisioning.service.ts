import { StatusCodes } from 'http-status-codes'
import { DataSource, QueryRunner } from 'typeorm'
import { InternalFlowiseError } from '../../errors/internalFlowiseError'
import { getRunningExpressApp } from '../../utils/getRunningExpressApp'
import { Organization, OrganizationName } from '../database/entities/organization.entity'
import { OrganizationUser, OrganizationUserStatus } from '../database/entities/organization-user.entity'
import { GeneralRole, Role } from '../database/entities/role.entity'
import { User, UserStatus } from '../database/entities/user.entity'
import { Workspace, WorkspaceName } from '../database/entities/workspace.entity'
import { WorkspaceUser, WorkspaceUserStatus } from '../database/entities/workspace-user.entity'
import logger from '../../utils/logger'

/**
 * Input for provisioning a user from Unblu JWT claims
 */
export interface UnbluProvisioningInput {
    unbluAccountId: string
    userId?: string
    email?: string
    name?: string
    isAdmin?: boolean
}

/**
 * Result of provisioning containing all created/found entities
 */
export interface ProvisioningResult {
    user: User
    organization: Organization
    workspace: Workspace
    workspaceUser: WorkspaceUser
    organizationUser: OrganizationUser
    ownerRole: Role
}

/**
 * Generates a placeholder email for users without email in JWT
 * @param userId The user ID to use in the email
 * @returns A placeholder email in format {userId}@unblu.local
 */
export function generatePlaceholderEmail(userId: string): string {
    return `${userId}@unblu.local`
}

/**
 * Service for auto-provisioning users, organizations, and workspaces from Unblu JWT tokens.
 *
 * When a JWT token is received from Unblu, this service ensures that the corresponding
 * User, Organization, Workspace, and their associations exist in the database.
 *
 * If the entities don't exist, they are created in the correct order to satisfy
 * foreign key constraints:
 * 1. User (with self-referencing createdBy/updatedBy)
 * 2. Organization (using unbluAccountId as ID)
 * 3. OrganizationUser (linking User to Organization with OWNER role)
 * 4. Workspace (using unbluAccountId as ID)
 * 5. WorkspaceUser (linking User to Workspace with OWNER role)
 */
export class UnbluUserProvisioningService {
    private dataSource: DataSource

    constructor() {
        const appServer = getRunningExpressApp()
        this.dataSource = appServer.AppDataSource
    }

    /**
     * Provision or get existing user, organization, workspace, and associations.
     * This is the main entry point for the service.
     *
     * Uses INSERT OR IGNORE for all entities, making it safe for concurrent calls.
     *
     * @param input The JWT payload data
     * @returns ProvisioningResult with all entities
     * @throws InternalFlowiseError if provisioning fails
     */
    public async provisionOrGetUser(input: UnbluProvisioningInput): Promise<ProvisioningResult> {
        const queryRunner = this.dataSource.createQueryRunner()
        await queryRunner.connect()

        try {
            // Derive user ID: use userId from JWT or fall back to unbluAccountId
            const userId = input.userId || input.unbluAccountId
            const email = input.email || generatePlaceholderEmail(userId)
            const name = input.name || userId

            logger.debug(`[Unblu Provisioning] Input: userId=${userId}, email=${email}, unbluAccountId=${input.unbluAccountId}`)

            // Get the OWNER role first (required for associations)
            const ownerRole = await this.getOwnerRole(queryRunner)

            // Create or get all entities (uses INSERT OR IGNORE for concurrent safety)
            const result = await this.createMissingEntities(
                queryRunner,
                userId,
                email,
                name,
                input.unbluAccountId,
                ownerRole
            )

            logger.info(`[Unblu Provisioning] Provisioned user: ${result.user.id}, workspace: ${input.unbluAccountId}`)

            return {
                ...result,
                ownerRole
            }
        } catch (error) {
            logger.error({ err: error }, '[Unblu Provisioning] Failed to provision user')
            throw new InternalFlowiseError(
                StatusCodes.INTERNAL_SERVER_ERROR,
                `Failed to provision user: ${error instanceof Error ? error.message : 'Unknown error'}`
            )
        } finally {
            await queryRunner.release()
        }
    }

    /**
     * Get the OWNER role from the database
     */
    private async getOwnerRole(queryRunner: QueryRunner): Promise<Role> {
        const ownerRole = await queryRunner.manager.findOne(Role, {
            where: { name: GeneralRole.OWNER, organizationId: undefined }
        })

        if (!ownerRole) {
            throw new InternalFlowiseError(StatusCodes.INTERNAL_SERVER_ERROR, 'OWNER role not found in database')
        }

        return ownerRole
    }

    /**
     * Create or get all entities in the correct order.
     * Each create method uses INSERT OR IGNORE for concurrent safety.
     */
    private async createMissingEntities(
        queryRunner: QueryRunner,
        userId: string,
        email: string,
        name: string,
        unbluAccountId: string,
        ownerRole: Role
    ): Promise<Omit<ProvisioningResult, 'ownerRole'>> {
        // 1. Create or get User
        const user = await this.createUser(queryRunner, userId, email, name)
        const actualUserId = user.id
        logger.debug(`[Unblu Provisioning] User: ${actualUserId}`)

        // 2. Create or get Organization
        const organization = await this.createOrganization(queryRunner, unbluAccountId, actualUserId)
        logger.debug(`[Unblu Provisioning] Organization: ${organization.id}`)

        // 3. Create or get OrganizationUser
        const organizationUser = await this.createOrganizationUser(queryRunner, unbluAccountId, actualUserId, ownerRole.id)
        logger.debug(`[Unblu Provisioning] OrganizationUser created/found`)

        // 4. Create or get Workspace
        const workspace = await this.createWorkspace(queryRunner, unbluAccountId, unbluAccountId, actualUserId)
        logger.debug(`[Unblu Provisioning] Workspace: ${workspace.id}`)

        // 5. Create or get WorkspaceUser
        const workspaceUser = await this.createWorkspaceUser(queryRunner, unbluAccountId, actualUserId, ownerRole.id)
        logger.debug(`[Unblu Provisioning] WorkspaceUser created/found`)

        return { user, organization, workspace, organizationUser, workspaceUser }
    }

    /**
     * Insert a record using INSERT OR IGNORE (ON CONFLICT DO NOTHING).
     * Returns true if inserted, false if already existed.
     */
    private async insertOrIgnore<T>(
        queryRunner: QueryRunner,
        entity: { new (): T },
        values: Record<string, any>
    ): Promise<boolean> {
        const result = await queryRunner.manager
            .createQueryBuilder()
            .insert()
            .into(entity)
            .values(values)
            .orIgnore()
            .execute()

        // SQLite returns affectedRows, PostgreSQL returns affected in identifiers
        return (result.raw?.changes ?? result.identifiers?.length ?? 0) > 0
    }

    /**
     * Create or get existing user with self-referencing createdBy/updatedBy.
     * Uses INSERT OR IGNORE for concurrent safety.
     */
    private async createUser(
        queryRunner: QueryRunner,
        userId: string,
        email: string,
        name: string
    ): Promise<User> {
        try {
            await this.insertOrIgnore(queryRunner, User, {
                id: userId,
                email,
                name,
                status: UserStatus.ACTIVE,
                createdBy: userId,
                updatedBy: userId
            })
        } catch (error) {
            // Fallback: if insert fails for any reason, try to find existing
            logger.debug(`[Unblu Provisioning] insertOrIgnore user failed, will lookup: ${error instanceof Error ? error.message : 'Unknown'}`)
        }

        const user = await queryRunner.manager.findOne(User, { where: { id: userId } })
        if (!user) {
            // Also try by email as fallback
            const userByEmail = await queryRunner.manager.findOne(User, { where: { email } })
            if (userByEmail) return userByEmail
            throw new Error(`Failed to create or find user: ${userId}`)
        }
        return user
    }

    /**
     * Create or get existing organization using unbluAccountId as ID.
     * Uses INSERT OR IGNORE for concurrent safety.
     */
    private async createOrganization(
        queryRunner: QueryRunner,
        unbluAccountId: string,
        userId: string
    ): Promise<Organization> {
        try {
            await this.insertOrIgnore(queryRunner, Organization, {
                id: unbluAccountId,
                name: OrganizationName.DEFAULT_ORGANIZATION,
                createdBy: userId,
                updatedBy: userId
            })
        } catch (error) {
            logger.debug(`[Unblu Provisioning] insertOrIgnore org failed, will lookup: ${error instanceof Error ? error.message : 'Unknown'}`)
        }

        const organization = await queryRunner.manager.findOne(Organization, { where: { id: unbluAccountId } })
        if (!organization) {
            throw new Error(`Failed to create or find organization: ${unbluAccountId}`)
        }
        return organization
    }

    /**
     * Create or get existing OrganizationUser association.
     * Uses INSERT OR IGNORE for concurrent safety.
     */
    private async createOrganizationUser(
        queryRunner: QueryRunner,
        organizationId: string,
        userId: string,
        roleId: string
    ): Promise<OrganizationUser> {
        try {
            await this.insertOrIgnore(queryRunner, OrganizationUser, {
                organizationId,
                userId,
                roleId,
                status: OrganizationUserStatus.ACTIVE,
                createdBy: userId,
                updatedBy: userId
            })
        } catch (error) {
            logger.debug(`[Unblu Provisioning] insertOrIgnore orgUser failed, will lookup: ${error instanceof Error ? error.message : 'Unknown'}`)
        }

        const organizationUser = await queryRunner.manager.findOne(OrganizationUser, {
            where: { organizationId, userId }
        })
        if (!organizationUser) {
            throw new Error(`Failed to create or find organization-user: ${organizationId}/${userId}`)
        }
        return organizationUser
    }

    /**
     * Create or get existing workspace using unbluAccountId as ID.
     * Uses INSERT OR IGNORE for concurrent safety.
     */
    private async createWorkspace(
        queryRunner: QueryRunner,
        workspaceId: string,
        organizationId: string,
        userId: string
    ): Promise<Workspace> {
        try {
            await this.insertOrIgnore(queryRunner, Workspace, {
                id: workspaceId,
                name: WorkspaceName.DEFAULT_WORKSPACE,
                organizationId,
                createdBy: userId,
                updatedBy: userId
            })
        } catch (error) {
            logger.debug(`[Unblu Provisioning] insertOrIgnore workspace failed, will lookup: ${error instanceof Error ? error.message : 'Unknown'}`)
        }

        const workspace = await queryRunner.manager.findOne(Workspace, { where: { id: workspaceId } })
        if (!workspace) {
            throw new Error(`Failed to create or find workspace: ${workspaceId}`)
        }
        return workspace
    }

    /**
     * Create or get existing WorkspaceUser association.
     * Uses INSERT OR IGNORE for concurrent safety.
     */
    private async createWorkspaceUser(
        queryRunner: QueryRunner,
        workspaceId: string,
        userId: string,
        roleId: string
    ): Promise<WorkspaceUser> {
        try {
            await this.insertOrIgnore(queryRunner, WorkspaceUser, {
                workspaceId,
                userId,
                roleId,
                status: WorkspaceUserStatus.ACTIVE,
                createdBy: userId,
                updatedBy: userId
            })
        } catch (error) {
            logger.debug(`[Unblu Provisioning] insertOrIgnore workspaceUser failed, will lookup: ${error instanceof Error ? error.message : 'Unknown'}`)
        }

        const workspaceUser = await queryRunner.manager.findOne(WorkspaceUser, {
            where: { workspaceId, userId }
        })
        if (!workspaceUser) {
            throw new Error(`Failed to create or find workspace-user: ${workspaceId}/${userId}`)
        }
        return workspaceUser
    }
}
