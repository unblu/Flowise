import { DataSource } from 'typeorm'
import { UnbluUserProvisioningService, generatePlaceholderEmail } from '../../../src/unblu/services/unblu-user-provisioning.service'
import { User } from '../../../src/unblu/database/entities/user.entity'
import { Organization } from '../../../src/unblu/database/entities/organization.entity'
import { Workspace } from '../../../src/unblu/database/entities/workspace.entity'
import { OrganizationUser } from '../../../src/unblu/database/entities/organization-user.entity'
import { WorkspaceUser } from '../../../src/unblu/database/entities/workspace-user.entity'
import { Role, GeneralRole } from '../../../src/unblu/database/entities/role.entity'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'

// Mock logger to avoid console output during tests
vi.mock('../../../src/utils/logger', () => ({
    default: {
        warn: vi.fn(),
        error: vi.fn(),
        debug: vi.fn(),
        info: vi.fn()
    }
}))

export function unbluUserProvisioningServiceTest() {
    describe('UnbluUserProvisioningService', () => {
        let dataSource: DataSource
        let provisioningService: UnbluUserProvisioningService
        const createdUserIds: string[] = []
        const createdOrgIds: string[] = []
        const createdWorkspaceIds: string[] = []

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            dataSource = appServer.AppDataSource
            provisioningService = new UnbluUserProvisioningService()
        })

        afterAll(async () => {
            // Clean up created entities in reverse order
            for (const workspaceId of createdWorkspaceIds) {
                try {
                    await dataSource.getRepository(WorkspaceUser).delete({ workspaceId })
                    await dataSource.getRepository(Workspace).delete({ id: workspaceId })
                } catch (e) {
                    // Ignore cleanup errors
                }
            }
            for (const orgId of createdOrgIds) {
                try {
                    await dataSource.getRepository(OrganizationUser).delete({ organizationId: orgId })
                    await dataSource.getRepository(Organization).delete({ id: orgId })
                } catch (e) {
                    // Ignore cleanup errors
                }
            }
            for (const userId of createdUserIds) {
                try {
                    await dataSource.getRepository(User).delete({ id: userId })
                } catch (e) {
                    // Ignore cleanup errors
                }
            }
        })

        describe('generatePlaceholderEmail', () => {
            it('should generate email in format {userId}@unblu.local', () => {
                expect(generatePlaceholderEmail('user-123')).toBe('user-123@unblu.local')
                expect(generatePlaceholderEmail('abc-def-ghi')).toBe('abc-def-ghi@unblu.local')
            })
        })

        describe('provisionOrGetUser', () => {
            it('should create new user, organization, workspace, and associations with all fields', async () => {
                const unbluAccountId = '11111111-1111-1111-1111-111111111111'
                const userId = '22222222-2222-2222-2222-222222222222'

                const result = await provisioningService.provisionOrGetUser({
                    unbluAccountId,
                    userId,
                    email: 'test@example.com',
                    name: 'Test User',
                    isAdmin: true
                })

                // Track for cleanup
                createdUserIds.push(result.user.id)
                createdOrgIds.push(result.organization.id)
                createdWorkspaceIds.push(result.workspace.id)

                // Verify user
                expect(result.user).toBeDefined()
                expect(result.user.id).toBe(userId)
                expect(result.user.email).toBe('test@example.com')
                expect(result.user.name).toBe('Test User')

                // Verify organization
                expect(result.organization).toBeDefined()
                expect(result.organization.id).toBe(unbluAccountId)
                expect(result.organization.name).toBe('Default Organization')

                // Verify workspace
                expect(result.workspace).toBeDefined()
                expect(result.workspace.id).toBe(unbluAccountId)
                expect(result.workspace.organizationId).toBe(unbluAccountId)

                // Verify organization user
                expect(result.organizationUser).toBeDefined()
                expect(result.organizationUser.organizationId).toBe(unbluAccountId)
                expect(result.organizationUser.userId).toBe(userId)

                // Verify workspace user
                expect(result.workspaceUser).toBeDefined()
                expect(result.workspaceUser.workspaceId).toBe(unbluAccountId)
                expect(result.workspaceUser.userId).toBe(userId)

                // Verify owner role
                expect(result.ownerRole).toBeDefined()
                expect(result.ownerRole.name.toLowerCase()).toBe(GeneralRole.OWNER)
            })

            it('should create user with only unbluAccountId (minimal input)', async () => {
                const unbluAccountId = '33333333-3333-3333-3333-333333333333'

                const result = await provisioningService.provisionOrGetUser({
                    unbluAccountId
                })

                // Track for cleanup
                createdUserIds.push(result.user.id)
                createdOrgIds.push(result.organization.id)
                createdWorkspaceIds.push(result.workspace.id)

                // User ID should fall back to unbluAccountId
                expect(result.user.id).toBe(unbluAccountId)

                // Email should be generated placeholder
                expect(result.user.email).toBe(`${unbluAccountId}@unblu.local`)

                // Name should fall back to user ID
                expect(result.user.name).toBe(unbluAccountId)
            })

            it('should return existing entities on second call (idempotency)', async () => {
                const unbluAccountId = '44444444-4444-4444-4444-444444444444'
                const userId = '55555555-5555-5555-5555-555555555555'

                // First call - creates entities
                const result1 = await provisioningService.provisionOrGetUser({
                    unbluAccountId,
                    userId,
                    email: 'idempotent@example.com',
                    name: 'Idempotent User'
                })

                // Track for cleanup
                createdUserIds.push(result1.user.id)
                createdOrgIds.push(result1.organization.id)
                createdWorkspaceIds.push(result1.workspace.id)

                // Second call - should return same entities
                const result2 = await provisioningService.provisionOrGetUser({
                    unbluAccountId,
                    userId,
                    email: 'idempotent@example.com',
                    name: 'Idempotent User'
                })

                // Verify same entities are returned
                expect(result2.user.id).toBe(result1.user.id)
                expect(result2.organization.id).toBe(result1.organization.id)
                expect(result2.workspace.id).toBe(result1.workspace.id)
            })

            it('should use unbluAccountId as userId when userId is not provided', async () => {
                const unbluAccountId = '66666666-6666-6666-6666-666666666666'

                const result = await provisioningService.provisionOrGetUser({
                    unbluAccountId,
                    email: 'nouserid@example.com',
                    name: 'No User ID'
                })

                // Track for cleanup
                createdUserIds.push(result.user.id)
                createdOrgIds.push(result.organization.id)
                createdWorkspaceIds.push(result.workspace.id)

                // User ID should equal unbluAccountId
                expect(result.user.id).toBe(unbluAccountId)
            })

            it('should generate placeholder email when email is not provided', async () => {
                const unbluAccountId = '77777777-7777-7777-7777-777777777777'
                const userId = '88888888-8888-8888-8888-888888888888'

                const result = await provisioningService.provisionOrGetUser({
                    unbluAccountId,
                    userId,
                    name: 'No Email User'
                })

                // Track for cleanup
                createdUserIds.push(result.user.id)
                createdOrgIds.push(result.organization.id)
                createdWorkspaceIds.push(result.workspace.id)

                // Email should be placeholder
                expect(result.user.email).toBe(`${userId}@unblu.local`)
            })

            it('should assign OWNER role to created user', async () => {
                const unbluAccountId = '99999999-9999-9999-9999-999999999999'

                const result = await provisioningService.provisionOrGetUser({
                    unbluAccountId
                })

                // Track for cleanup
                createdUserIds.push(result.user.id)
                createdOrgIds.push(result.organization.id)
                createdWorkspaceIds.push(result.workspace.id)

                // Verify OWNER role is assigned
                expect(result.ownerRole.name.toLowerCase()).toBe(GeneralRole.OWNER)
                expect(result.organizationUser.roleId).toBe(result.ownerRole.id)
                expect(result.workspaceUser.roleId).toBe(result.ownerRole.id)
            })
        })
    })
}
