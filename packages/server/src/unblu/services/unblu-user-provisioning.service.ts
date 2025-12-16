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

            // Get the OWNER role first (required for associations)
            const ownerRole = await this.getOwnerRole(queryRunner)

            // Check if all entities already exist
            const existingResult = await this.findExistingEntities(queryRunner, userId, input.unbluAccountId)

            if (existingResult) {
                logger.debug(`[Unblu Provisioning] Found existing user: ${userId}, workspace: ${input.unbluAccountId}`)
                return {
                    ...existingResult,
                    ownerRole
                }
            }

            // Need to create entities - use transaction
            await queryRunner.startTransaction()

            try {
                const result = await this.createAllEntities(
                    queryRunner,
                    userId,
                    email,
                    name,
                    input.unbluAccountId,
                    ownerRole
                )

                await queryRunner.commitTransaction()
                logger.info(`[Unblu Provisioning] Created new user: ${userId}, workspace: ${input.unbluAccountId}`)

                return {
                    ...result,
                    ownerRole
                }
            } catch (error) {
                await queryRunner.rollbackTransaction()

                // Handle race condition: another request may have created the entities
                if (this.isDuplicateKeyError(error)) {
                    logger.debug(`[Unblu Provisioning] Race condition detected, retrying lookup for user: ${userId}`)
                    const retryResult = await this.findExistingEntities(queryRunner, userId, input.unbluAccountId)
                    if (retryResult) {
                        return {
                            ...retryResult,
                            ownerRole
                        }
                    }
                }

                throw error
            }
        } catch (error) {
            logger.error('[Unblu Provisioning] Failed to provision user:', error)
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
     * Find existing entities if they all exist
     */
    private async findExistingEntities(
        queryRunner: QueryRunner,
        userId: string,
        unbluAccountId: string
    ): Promise<Omit<ProvisioningResult, 'ownerRole'> | null> {
        // Check user
        const user = await queryRunner.manager.findOne(User, { where: { id: userId } })
        if (!user) return null

        // Check organization (using unbluAccountId as ID)
        const organization = await queryRunner.manager.findOne(Organization, { where: { id: unbluAccountId } })
        if (!organization) return null

        // Check workspace (using unbluAccountId as ID)
        const workspace = await queryRunner.manager.findOne(Workspace, { where: { id: unbluAccountId } })
        if (!workspace) return null

        // Check organization user association
        const organizationUser = await queryRunner.manager.findOne(OrganizationUser, {
            where: { organizationId: unbluAccountId, userId }
        })
        if (!organizationUser) return null

        // Check workspace user association
        const workspaceUser = await queryRunner.manager.findOne(WorkspaceUser, {
            where: { workspaceId: unbluAccountId, userId }
        })
        if (!workspaceUser) return null

        return { user, organization, workspace, organizationUser, workspaceUser }
    }

    /**
     * Create all entities in the correct order within a transaction
     */
    private async createAllEntities(
        queryRunner: QueryRunner,
        userId: string,
        email: string,
        name: string,
        unbluAccountId: string,
        ownerRole: Role
    ): Promise<Omit<ProvisioningResult, 'ownerRole'>> {
        // 1. Create User first (with self-referencing createdBy/updatedBy)
        const user = await this.createUser(queryRunner, userId, email, name)

        // 2. Create Organization (using unbluAccountId as ID)
        const organization = await this.createOrganization(queryRunner, unbluAccountId, userId)

        // 3. Create OrganizationUser association
        const organizationUser = await this.createOrganizationUser(queryRunner, unbluAccountId, userId, ownerRole.id)

        // 4. Create Workspace (using unbluAccountId as ID)
        const workspace = await this.createWorkspace(queryRunner, unbluAccountId, unbluAccountId, userId)

        // 5. Create WorkspaceUser association
        const workspaceUser = await this.createWorkspaceUser(queryRunner, unbluAccountId, userId, ownerRole.id)

        return { user, organization, workspace, organizationUser, workspaceUser }
    }

    /**
     * Create a new user with self-referencing createdBy/updatedBy
     */
    private async createUser(
        queryRunner: QueryRunner,
        userId: string,
        email: string,
        name: string
    ): Promise<User> {
        const user = queryRunner.manager.create(User, {
            id: userId,
            email,
            name,
            status: UserStatus.ACTIVE,
            createdBy: userId, // Self-reference
            updatedBy: userId  // Self-reference
        })

        return await queryRunner.manager.save(User, user)
    }

    /**
     * Create a new organization using unbluAccountId as ID
     */
    private async createOrganization(
        queryRunner: QueryRunner,
        unbluAccountId: string,
        userId: string
    ): Promise<Organization> {
        const organization = queryRunner.manager.create(Organization, {
            id: unbluAccountId,
            name: OrganizationName.DEFAULT_ORGANIZATION,
            createdBy: userId,
            updatedBy: userId
        })

        return await queryRunner.manager.save(Organization, organization)
    }

    /**
     * Create OrganizationUser association
     */
    private async createOrganizationUser(
        queryRunner: QueryRunner,
        organizationId: string,
        userId: string,
        roleId: string
    ): Promise<OrganizationUser> {
        const organizationUser = queryRunner.manager.create(OrganizationUser, {
            organizationId,
            userId,
            roleId,
            status: OrganizationUserStatus.ACTIVE,
            createdBy: userId,
            updatedBy: userId
        })

        return await queryRunner.manager.save(OrganizationUser, organizationUser)
    }

    /**
     * Create a new workspace using unbluAccountId as ID
     */
    private async createWorkspace(
        queryRunner: QueryRunner,
        workspaceId: string,
        organizationId: string,
        userId: string
    ): Promise<Workspace> {
        const workspace = queryRunner.manager.create(Workspace, {
            id: workspaceId,
            name: WorkspaceName.DEFAULT_WORKSPACE,
            organizationId,
            createdBy: userId,
            updatedBy: userId
        })

        return await queryRunner.manager.save(Workspace, workspace)
    }

    /**
     * Create WorkspaceUser association
     */
    private async createWorkspaceUser(
        queryRunner: QueryRunner,
        workspaceId: string,
        userId: string,
        roleId: string
    ): Promise<WorkspaceUser> {
        const workspaceUser = queryRunner.manager.create(WorkspaceUser, {
            workspaceId,
            userId,
            roleId,
            status: WorkspaceUserStatus.ACTIVE,
            createdBy: userId,
            updatedBy: userId
        })

        return await queryRunner.manager.save(WorkspaceUser, workspaceUser)
    }

    /**
     * Check if an error is a duplicate key constraint error
     */
    private isDuplicateKeyError(error: unknown): boolean {
        if (error instanceof Error) {
            const message = error.message.toLowerCase()
            // SQLite
            if (message.includes('unique constraint') || message.includes('sqlite_constraint')) {
                return true
            }
            // PostgreSQL
            if (message.includes('duplicate key') || message.includes('unique_violation')) {
                return true
            }
            // MySQL
            if (message.includes('duplicate entry') || message.includes('er_dup_entry')) {
                return true
            }
        }
        return false
    }
}
