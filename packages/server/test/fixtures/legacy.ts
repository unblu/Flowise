/**
 * Legacy fixture functions for backward compatibility
 *
 * These functions maintain the old API and are used by existing tests.
 * New tests should use the FixtureManager system instead.
 */

import { DataSource } from 'typeorm'
import { Organization } from '../../src/enterprise/database/entities/organization.entity'
import { Workspace } from '../../src/enterprise/database/entities/workspace.entity'
import { User } from '../../src/enterprise/database/entities/user.entity'
import { Role, GeneralRole } from '../../src/enterprise/database/entities/role.entity'
import { OrganizationUser } from '../../src/enterprise/database/entities/organization-user.entity'
import { WorkspaceUser } from '../../src/enterprise/database/entities/workspace-user.entity'
import { getHash } from '../../src/enterprise/utils/encryption.util'

export interface TestFixtures {
    organization: Organization
    workspace: Workspace
    user: User
    adminRole: Role
    organizationUser: OrganizationUser
    workspaceUser: WorkspaceUser
}

export const TEST_USER_PASSWORD = 'testPassword123'

export async function createTestFixtures(dataSource: DataSource): Promise<TestFixtures> {
    // Use valid UUIDs for test data
    const USER_ID = '550e8400-e29b-41d4-a716-446655440003'
    const ORG_ID = '550e8400-e29b-41d4-a716-446655440001'
    const WORKSPACE_ID = '550e8400-e29b-41d4-a716-446655440002'
    const ROLE_ID = '550e8400-e29b-41d4-a716-446655440004'

    // 1. Get the existing OWNER role (created by system initialization)
    const ownerRole = await dataSource.getRepository(Role).findOne({
        where: { name: GeneralRole.OWNER, organizationId: null }
    })
    if (!ownerRole) {
        throw new Error('OWNER role not found! System should have created it during initialization.')
    }

    // 2. Create test user FIRST (needed for createdBy/updatedBy)
    // Self-referencing for createdBy/updatedBy
    const user = new User()
    user.id = USER_ID
    user.name = 'Test User'
    user.email = 'test@example.com'
    user.credential = getHash(TEST_USER_PASSWORD) // Hashed password
    user.status = 'active'
    user.createdBy = USER_ID // Self-reference
    user.updatedBy = USER_ID // Self-reference
    user.createdDate = new Date()
    user.updatedDate = new Date()
    await dataSource.getRepository(User).save(user)

    // 3. Create test organization (with createdBy/updatedBy)
    const organization = new Organization()
    organization.id = ORG_ID
    organization.name = 'Test Organization'
    organization.createdBy = user.id
    organization.updatedBy = user.id
    organization.createdDate = new Date()
    organization.updatedDate = new Date()
    await dataSource.getRepository(Organization).save(organization)

    // 4. Create admin role
    const adminRole = new Role()
    adminRole.id = ROLE_ID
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
    workspace.id = WORKSPACE_ID
    workspace.name = 'Test Workspace'
    workspace.organizationId = organization.id
    workspace.createdBy = user.id
    workspace.updatedBy = user.id
    workspace.createdDate = new Date()
    workspace.updatedDate = new Date()
    await dataSource.getRepository(Workspace).save(workspace)

    // 6. Create OrganizationUser (links user to organization)
    const organizationUser = new OrganizationUser()
    organizationUser.id = '550e8400-e29b-41d4-a716-446655440005'
    organizationUser.userId = user.id
    organizationUser.organizationId = organization.id
    organizationUser.roleId = ownerRole.id // Use system OWNER role for org admin
    organizationUser.status = 'active'
    organizationUser.createdBy = user.id
    organizationUser.updatedBy = user.id
    organizationUser.createdDate = new Date()
    organizationUser.updatedDate = new Date()
    await dataSource.getRepository(OrganizationUser).save(organizationUser)

    // 7. Create WorkspaceUser (links user to workspace with role)
    const workspaceUser = new WorkspaceUser()
    workspaceUser.id = '550e8400-e29b-41d4-a716-446655440006'
    workspaceUser.userId = user.id
    workspaceUser.workspaceId = workspace.id
    workspaceUser.roleId = ownerRole.id // Use system OWNER role for full access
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
        organizationUser,
        workspaceUser
    }
}

export async function cleanupTestFixtures(dataSource: DataSource): Promise<void> {
    // Clean up in reverse order of dependencies
    await dataSource.getRepository(Workspace).delete({})
    await dataSource.getRepository(User).delete({})
    await dataSource.getRepository(Role).delete({})
    await dataSource.getRepository(Organization).delete({})
}
