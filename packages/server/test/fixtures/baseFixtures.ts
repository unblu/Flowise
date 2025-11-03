import { DataSource } from 'typeorm'
import { Organization } from '../../src/enterprise/database/entities/organization.entity'
import { Workspace } from '../../src/enterprise/database/entities/workspace.entity'
import { User } from '../../src/enterprise/database/entities/user.entity'
import { Role, GeneralRole } from '../../src/enterprise/database/entities/role.entity'
import { OrganizationUser } from '../../src/enterprise/database/entities/organization-user.entity'
import { WorkspaceUser } from '../../src/enterprise/database/entities/workspace-user.entity'
import { getHash } from '../../src/enterprise/utils/encryption.util'
import { TestFixture } from './fixtureManager'

export interface BaseFixtureData {
    organization: Organization
    workspace: Workspace
    user: User
    adminRole: Role
    ownerRole: Role
    organizationUser: OrganizationUser
    workspaceUser: WorkspaceUser
}

export const TEST_USER_PASSWORD = 'testPassword123'

// Use consistent test IDs
export const BASE_TEST_IDS = {
    userId: '550e8400-e29b-41d4-a716-446655440003',
    organizationId: '550e8400-e29b-41d4-a716-446655440001',
    workspaceId: '550e8400-e29b-41d4-a716-446655440002',
    adminRoleId: '550e8400-e29b-41d4-a716-446655440004',
    organizationUserId: '550e8400-e29b-41d4-a716-446655440005',
    workspaceUserId: '550e8400-e29b-41d4-a716-446655440006'
}

/**
 * Creates base fixtures needed for most tests (org, workspace, user, roles)
 */
export const baseFixture: TestFixture = {
    async setup(dataSource: DataSource): Promise<BaseFixtureData> {
        // 1. Get the existing OWNER role (created by system initialization)
        const ownerRole = await dataSource.getRepository(Role).findOne({
            where: { name: GeneralRole.OWNER, organizationId: null }
        })
        if (!ownerRole) {
            throw new Error('OWNER role not found! System should have created it during initialization.')
        }

        // 2. Create test user FIRST (needed for createdBy/updatedBy)
        const user = new User()
        user.id = BASE_TEST_IDS.userId
        user.name = 'Test User'
        user.email = 'test@example.com'
        user.credential = getHash(TEST_USER_PASSWORD)
        user.status = 'active'
        user.createdBy = BASE_TEST_IDS.userId // Self-reference
        user.updatedBy = BASE_TEST_IDS.userId
        user.createdDate = new Date()
        user.updatedDate = new Date()
        await dataSource.getRepository(User).save(user)

        // 3. Create test organization
        const organization = new Organization()
        organization.id = BASE_TEST_IDS.organizationId
        organization.name = 'Test Organization'
        organization.createdBy = user.id
        organization.updatedBy = user.id
        organization.createdDate = new Date()
        organization.updatedDate = new Date()
        await dataSource.getRepository(Organization).save(organization)

        // 4. Create admin role
        const adminRole = new Role()
        adminRole.id = BASE_TEST_IDS.adminRoleId
        adminRole.name = 'Admin'
        adminRole.permissions = JSON.stringify(['*'])
        adminRole.organizationId = organization.id
        adminRole.createdBy = user.id
        adminRole.updatedBy = user.id
        adminRole.createdDate = new Date()
        adminRole.updatedDate = new Date()
        await dataSource.getRepository(Role).save(adminRole)

        // 5. Create test workspace
        const workspace = new Workspace()
        workspace.id = BASE_TEST_IDS.workspaceId
        workspace.name = 'Test Workspace'
        workspace.organizationId = organization.id
        workspace.createdBy = user.id
        workspace.updatedBy = user.id
        workspace.createdDate = new Date()
        workspace.updatedDate = new Date()
        await dataSource.getRepository(Workspace).save(workspace)

        // 6. Create OrganizationUser
        const organizationUser = new OrganizationUser()
        organizationUser.id = BASE_TEST_IDS.organizationUserId
        organizationUser.userId = user.id
        organizationUser.organizationId = organization.id
        organizationUser.roleId = ownerRole.id
        organizationUser.status = 'active'
        organizationUser.createdBy = user.id
        organizationUser.updatedBy = user.id
        organizationUser.createdDate = new Date()
        organizationUser.updatedDate = new Date()
        await dataSource.getRepository(OrganizationUser).save(organizationUser)

        // 7. Create WorkspaceUser
        const workspaceUser = new WorkspaceUser()
        workspaceUser.id = BASE_TEST_IDS.workspaceUserId
        workspaceUser.userId = user.id
        workspaceUser.workspaceId = workspace.id
        workspaceUser.roleId = ownerRole.id
        workspaceUser.status = 'active'
        workspaceUser.createdBy = user.id
        workspaceUser.updatedBy = user.id
        workspaceUser.createdDate = new Date()
        workspaceUser.updatedDate = new Date()
        await dataSource.getRepository(WorkspaceUser).save(workspaceUser)

        return {
            organization,
            workspace,
            user,
            adminRole,
            ownerRole,
            organizationUser,
            workspaceUser
        }
    },

    async cleanup(dataSource: DataSource, setupResult: BaseFixtureData): Promise<void> {
        // Clean up in reverse order of dependencies
        if (setupResult?.workspaceUser) {
            // WorkspaceUser has composite primary key (workspaceId + userId)
            await dataSource.getRepository(WorkspaceUser).delete({
                workspaceId: setupResult.workspaceUser.workspaceId,
                userId: setupResult.workspaceUser.userId
            })
        }
        if (setupResult?.organizationUser) {
            // OrganizationUser has composite primary key (organizationId + userId)
            await dataSource.getRepository(OrganizationUser).delete({
                organizationId: setupResult.organizationUser.organizationId,
                userId: setupResult.organizationUser.userId
            })
        }
        if (setupResult?.workspace) {
            await dataSource.getRepository(Workspace).delete({ id: setupResult.workspace.id })
        }
        if (setupResult?.adminRole) {
            await dataSource.getRepository(Role).delete({ id: setupResult.adminRole.id })
        }
        if (setupResult?.organization) {
            await dataSource.getRepository(Organization).delete({ id: setupResult.organization.id })
        }
        if (setupResult?.user) {
            await dataSource.getRepository(User).delete({ id: setupResult.user.id })
        }
    }
}
