import { DataSource } from 'typeorm'
import { Organization } from '../../src/enterprise/database/entities/organization.entity'
import { Workspace } from '../../src/enterprise/database/entities/workspace.entity'
import { User } from '../../src/enterprise/database/entities/user.entity'
import { Role } from '../../src/enterprise/database/entities/role.entity'

export interface TestFixtures {
    organization: Organization
    workspace: Workspace
    user: User
    adminRole: Role
}

export async function createTestFixtures(dataSource: DataSource): Promise<TestFixtures> {
    // 1. Create test user FIRST (needed for createdBy/updatedBy)
    // Self-referencing for createdBy/updatedBy
    const user = new User()
    user.id = 'test-user-id'
    user.name = 'Test User'
    user.email = 'test@example.com'
    user.status = 'active'
    user.createdBy = 'test-user-id' // Self-reference
    user.updatedBy = 'test-user-id' // Self-reference
    user.createdDate = new Date()
    user.updatedDate = new Date()
    await dataSource.getRepository(User).save(user)

    // 2. Create test organization (with createdBy/updatedBy)
    const organization = new Organization()
    organization.id = 'test-org-id'
    organization.name = 'Test Organization'
    organization.createdBy = user.id
    organization.updatedBy = user.id
    organization.createdDate = new Date()
    organization.updatedDate = new Date()
    await dataSource.getRepository(Organization).save(organization)

    // 3. Create admin role
    const adminRole = new Role()
    adminRole.id = 'admin-role-id'
    adminRole.name = 'Admin'
    adminRole.permissions = JSON.stringify(['*'])
    adminRole.organizationId = organization.id
    adminRole.createdBy = user.id
    adminRole.updatedBy = user.id
    adminRole.createdDate = new Date()
    adminRole.updatedDate = new Date()
    await dataSource.getRepository(Role).save(adminRole)

    // 4. Create test workspace
    const workspace = new Workspace()
    workspace.id = 'test-workspace-id'
    workspace.name = 'Test Workspace'
    workspace.organizationId = organization.id
    workspace.createdBy = user.id
    workspace.updatedBy = user.id
    workspace.createdDate = new Date()
    workspace.updatedDate = new Date()
    await dataSource.getRepository(Workspace).save(workspace)

    return {
        organization,
        workspace,
        user,
        adminRole
    }
}

export async function cleanupTestFixtures(dataSource: DataSource): Promise<void> {
    // Clean up in reverse order of dependencies
    await dataSource.getRepository(Workspace).delete({})
    await dataSource.getRepository(User).delete({})
    await dataSource.getRepository(Role).delete({})
    await dataSource.getRepository(Organization).delete({})
}
