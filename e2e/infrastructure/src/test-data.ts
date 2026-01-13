import { DataSource } from 'typeorm'
import {
    TEST_ADMIN_NAME,
    TEST_ADMIN_EMAIL,
    TEST_ADMIN_PASSWORD
} from './config'
import { logger } from './logger'

// Fixed UUIDs for test data - makes debugging easier
// UUID format: xxxxxxxx-xxxx-Mxxx-Nxxx-xxxxxxxxxxxx
// M = version (1-5), N = variant (8, 9, a, b)
// We use version 4 (random) and variant 'a'
export const TEST_IDS = {
    userId: 'e2e00000-0000-4000-a000-000000000001',
    organizationId: 'e2e00000-0000-4000-a000-000000000002',
    workspaceId: 'e2e00000-0000-4000-a000-000000000003',
    adminRoleId: 'e2e00000-0000-4000-a000-000000000004'
    // Note: OrganizationUser and WorkspaceUser use composite keys (orgId+userId, wsId+userId)
}

export interface TestData {
    userId: string
    organizationId: string
    workspaceId: string
    email: string
    password: string
}

/**
 * Sets up initial test data (organization, user, workspace).
 * Must be called AFTER the server is started (so entities are available).
 */
export async function setupTestData(dataSource: DataSource): Promise<TestData> {
    logger.info('Setting up test data...')

    // Dynamic imports using relative paths to packages/server/dist
    // This avoids workspace symlink resolution issues with Playwright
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
    const user = new User()
    user.id = TEST_IDS.userId
    user.name = TEST_ADMIN_NAME
    user.email = TEST_ADMIN_EMAIL
    user.credential = getHash(TEST_ADMIN_PASSWORD)
    user.status = 'active'
    user.createdBy = TEST_IDS.userId
    user.updatedBy = TEST_IDS.userId
    user.createdDate = new Date()
    user.updatedDate = new Date()
    await dataSource.getRepository(User).save(user)

    // 3. Create organization
    const organization = new Organization()
    organization.id = TEST_IDS.organizationId
    organization.name = 'E2E Test Organization'
    organization.createdBy = user.id
    organization.updatedBy = user.id
    organization.createdDate = new Date()
    organization.updatedDate = new Date()
    await dataSource.getRepository(Organization).save(organization)

    // 4. Create admin role for the organization
    const adminRole = new Role()
    adminRole.id = TEST_IDS.adminRoleId
    adminRole.name = 'Admin'
    adminRole.permissions = JSON.stringify(['*'])
    adminRole.organizationId = organization.id
    adminRole.createdBy = user.id
    adminRole.updatedBy = user.id
    adminRole.createdDate = new Date()
    adminRole.updatedDate = new Date()
    await dataSource.getRepository(Role).save(adminRole)

    // 5. Create workspace
    const workspace = new Workspace()
    workspace.id = TEST_IDS.workspaceId
    workspace.name = 'E2E Test Workspace'
    workspace.organizationId = organization.id
    workspace.createdBy = user.id
    workspace.updatedBy = user.id
    workspace.createdDate = new Date()
    workspace.updatedDate = new Date()
    await dataSource.getRepository(Workspace).save(workspace)

    // 6. Link user to organization (as owner)
    // Note: OrganizationUser uses composite key (organizationId + userId)
    const organizationUser = new OrganizationUser()
    organizationUser.organizationId = organization.id
    organizationUser.userId = user.id
    organizationUser.roleId = ownerRole.id
    organizationUser.status = 'active'
    organizationUser.createdBy = user.id
    organizationUser.updatedBy = user.id
    organizationUser.createdDate = new Date()
    organizationUser.updatedDate = new Date()
    await dataSource.getRepository(OrganizationUser).save(organizationUser)

    // 7. Link user to workspace (as owner)
    // Note: WorkspaceUser uses composite key (workspaceId + userId)
    const workspaceUser = new WorkspaceUser()
    workspaceUser.workspaceId = workspace.id
    workspaceUser.userId = user.id
    workspaceUser.roleId = ownerRole.id
    workspaceUser.status = 'active'
    workspaceUser.createdBy = user.id
    workspaceUser.updatedBy = user.id
    workspaceUser.createdDate = new Date()
    workspaceUser.updatedDate = new Date()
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
