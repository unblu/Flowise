import { DataSource } from 'typeorm'
import {
    TEST_ADMIN_NAME,
    TEST_ADMIN_EMAIL,
    TEST_ADMIN_PASSWORD
} from './config'
import { logger } from './logger'

// Fixed UUIDs for test data - makes debugging easier
export const TEST_IDS = {
    userId: 'e2e00000-0000-4000-a000-000000000001',
    organizationId: 'e2e00000-0000-4000-a000-000000000002',
    workspaceId: 'e2e00000-0000-4000-a000-000000000003',
    adminRoleId: 'e2e00000-0000-4000-a000-000000000004'
}

export interface TestData {
    userId: string
    organizationId: string
    workspaceId: string
    email: string
    password: string
}

// Helper to set common audit fields on entities
function setAuditFields<T extends object>(entity: T, userId: string): T {
    return Object.assign(entity, {
        createdBy: userId,
        updatedBy: userId,
        createdDate: new Date(),
        updatedDate: new Date()
    })
}

/**
 * Sets up initial test data (organization, user, workspace).
 * Must be called AFTER the server is started (so entities are available).
 */
export async function setupTestData(dataSource: DataSource): Promise<TestData> {
    logger.info('Setting up test data...')

    // Dynamic imports to avoid workspace symlink resolution issues with Playwright
    const serverDist = '../../../packages/server/dist'
    const { Organization } = await import(`${serverDist}/unblu/database/entities/organization.entity`)
    const { Workspace } = await import(`${serverDist}/unblu/database/entities/workspace.entity`)
    const { User } = await import(`${serverDist}/unblu/database/entities/user.entity`)
    const { Role, GeneralRole } = await import(`${serverDist}/unblu/database/entities/role.entity`)
    const { OrganizationUser } = await import(`${serverDist}/unblu/database/entities/organization-user.entity`)
    const { WorkspaceUser } = await import(`${serverDist}/unblu/database/entities/workspace-user.entity`)
    const { getHash } = await import(`${serverDist}/unblu/utils/encryption.util`)

    // 1. Get the OWNER role (created by system initialization)
    const ownerRole = await dataSource.getRepository(Role).findOne({
        where: { name: GeneralRole.OWNER, organizationId: null as any }
    })
    if (!ownerRole) {
        throw new Error('OWNER role not found! Make sure the server initialized correctly.')
    }

    // 2. Create test user
    const user = setAuditFields(new User(), TEST_IDS.userId)
    user.id = TEST_IDS.userId
    user.name = TEST_ADMIN_NAME
    user.email = TEST_ADMIN_EMAIL
    user.credential = getHash(TEST_ADMIN_PASSWORD)
    user.status = 'active'
    await dataSource.getRepository(User).save(user)

    // 3. Create organization
    const organization = setAuditFields(new Organization(), user.id)
    organization.id = TEST_IDS.organizationId
    organization.name = 'E2E Test Organization'
    await dataSource.getRepository(Organization).save(organization)

    // 4. Create admin role for the organization
    const adminRole = setAuditFields(new Role(), user.id)
    adminRole.id = TEST_IDS.adminRoleId
    adminRole.name = 'Admin'
    adminRole.permissions = JSON.stringify(['*'])
    adminRole.organizationId = organization.id
    await dataSource.getRepository(Role).save(adminRole)

    // 5. Create workspace
    const workspace = setAuditFields(new Workspace(), user.id)
    workspace.id = TEST_IDS.workspaceId
    workspace.name = 'E2E Test Workspace'
    workspace.organizationId = organization.id
    await dataSource.getRepository(Workspace).save(workspace)

    // 6. Link user to organization (as owner)
    const organizationUser = setAuditFields(new OrganizationUser(), user.id)
    organizationUser.organizationId = organization.id
    organizationUser.userId = user.id
    organizationUser.roleId = ownerRole.id
    organizationUser.status = 'active'
    await dataSource.getRepository(OrganizationUser).save(organizationUser)

    // 7. Link user to workspace (as owner)
    const workspaceUser = setAuditFields(new WorkspaceUser(), user.id)
    workspaceUser.workspaceId = workspace.id
    workspaceUser.userId = user.id
    workspaceUser.roleId = ownerRole.id
    workspaceUser.status = 'active'
    await dataSource.getRepository(WorkspaceUser).save(workspaceUser)

    logger.info(`Test data created: User ${TEST_ADMIN_EMAIL} / ${TEST_ADMIN_PASSWORD}`)

    return {
        userId: user.id,
        organizationId: organization.id,
        workspaceId: workspace.id,
        email: TEST_ADMIN_EMAIL,
        password: TEST_ADMIN_PASSWORD
    }
}
