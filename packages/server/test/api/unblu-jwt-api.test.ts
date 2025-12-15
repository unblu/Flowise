import supertest from 'supertest'
import jwt from 'jsonwebtoken'
import { StatusCodes } from 'http-status-codes'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { User } from '../../src/unblu/database/entities/user.entity'
import { Organization } from '../../src/unblu/database/entities/organization.entity'
import { Workspace } from '../../src/unblu/database/entities/workspace.entity'
import { OrganizationUser } from '../../src/unblu/database/entities/organization-user.entity'
import { WorkspaceUser } from '../../src/unblu/database/entities/workspace-user.entity'
import { DataSource } from 'typeorm'

/**
 * Helper to generate test JWT tokens
 */
const generateUnbluToken = (payload: {
    unbluAccountId: string
    userId?: string
    email?: string
    name?: string
    isAdmin?: boolean
    permissions?: string[]
}): string => {
    return jwt.sign(payload, 'test-secret', {
        algorithm: 'HS256',
        expiresIn: '1h'
    })
}

/**
 * Creates a supertest request with Unblu JWT auth header
 */
function createUnbluJwtRequest(token: string) {
    const app = getRunningExpressApp().app
    return {
        get: (url: string) => supertest(app).get(url).set('Authorization', `Bearer ${token}`),
        post: (url: string) => supertest(app).post(url).set('Authorization', `Bearer ${token}`),
        put: (url: string) => supertest(app).put(url).set('Authorization', `Bearer ${token}`),
        delete: (url: string) => supertest(app).delete(url).set('Authorization', `Bearer ${token}`),
        patch: (url: string) => supertest(app).patch(url).set('Authorization', `Bearer ${token}`)
    }
}

export function unbluJwtApiTest() {
    describe('Unblu JWT API Tests', () => {
        let dataSource: DataSource
        const createdAccountIds: string[] = []

        beforeAll(async () => {
            // Enable Unblu auth for these tests
            process.env.UNBLU_AUTH_ENABLED = 'true'
            process.env.UNBLU_JWT_VERIFY_SIGNATURE = 'false' // Decode only mode

            const appServer = getRunningExpressApp()
            dataSource = appServer.AppDataSource
        })

        afterAll(async () => {
            // Clean up created entities
            for (const accountId of createdAccountIds) {
                try {
                    await dataSource.getRepository(WorkspaceUser).delete({ workspaceId: accountId })
                    await dataSource.getRepository(Workspace).delete({ id: accountId })
                    await dataSource.getRepository(OrganizationUser).delete({ organizationId: accountId })
                    await dataSource.getRepository(Organization).delete({ id: accountId })
                    await dataSource.getRepository(User).delete({ id: accountId })
                } catch (e) {
                    // Ignore cleanup errors
                }
            }

            // Restore environment
            delete process.env.UNBLU_AUTH_ENABLED
            delete process.env.UNBLU_JWT_VERIFY_SIGNATURE
        })

        describe('Auto-provisioning on first request', () => {
            it('should auto-create user, organization, workspace on first request', async () => {
                const unbluAccountId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
                createdAccountIds.push(unbluAccountId)

                const token = generateUnbluToken({
                    unbluAccountId,
                    email: 'unblu-test@example.com',
                    name: 'Unblu Test User'
                })

                const request = createUnbluJwtRequest(token)
                const response = await request.get('/api/v1/chatflows')

                expect(response.status).toBe(StatusCodes.OK)

                // Verify user was created
                const user = await dataSource.getRepository(User).findOne({ where: { id: unbluAccountId } })
                expect(user).toBeDefined()
                expect(user?.email).toBe('unblu-test@example.com')
                expect(user?.name).toBe('Unblu Test User')

                // Verify organization was created
                const org = await dataSource.getRepository(Organization).findOne({ where: { id: unbluAccountId } })
                expect(org).toBeDefined()

                // Verify workspace was created
                const workspace = await dataSource.getRepository(Workspace).findOne({ where: { id: unbluAccountId } })
                expect(workspace).toBeDefined()
            })

            it('should generate placeholder email when email not provided', async () => {
                const unbluAccountId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
                createdAccountIds.push(unbluAccountId)

                const token = generateUnbluToken({
                    unbluAccountId,
                    name: 'No Email User'
                })

                const request = createUnbluJwtRequest(token)
                await request.get('/api/v1/chatflows').expect(StatusCodes.OK)

                // Verify user has placeholder email
                const user = await dataSource.getRepository(User).findOne({ where: { id: unbluAccountId } })
                expect(user?.email).toBe(`${unbluAccountId}@unblu.local`)
            })

            it('should use separate userId when provided', async () => {
                const unbluAccountId = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
                const userId = 'dddddddd-dddd-dddd-dddd-dddddddddddd'
                createdAccountIds.push(unbluAccountId)
                createdAccountIds.push(userId)

                const token = generateUnbluToken({
                    unbluAccountId,
                    userId,
                    email: 'separate-user@example.com'
                })

                const request = createUnbluJwtRequest(token)
                await request.get('/api/v1/chatflows').expect(StatusCodes.OK)

                // Verify user was created with the specified userId
                const user = await dataSource.getRepository(User).findOne({ where: { id: userId } })
                expect(user).toBeDefined()
                expect(user?.id).toBe(userId)
            })
        })

        describe('POST /api/v1/credentials - Create credential with JWT', () => {
            it('should create a credential with Unblu JWT auth (original failing case)', async () => {
                const unbluAccountId = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'
                createdAccountIds.push(unbluAccountId)

                const token = generateUnbluToken({
                    unbluAccountId,
                    email: 'credential-test@example.com',
                    name: 'Credential Test User'
                })

                const request = createUnbluJwtRequest(token)

                // This was the original failing request
                const response = await request.post('/api/v1/credentials').send({
                    name: 'Test Unblu Credential',
                    credentialName: 'googleVertexAuth',
                    plainDataObj: {
                        googleApplicationCredentialFilePath: '',
                        googleApplicationCredential: '',
                        projectID: ''
                    }
                })

                expect(response.status).toBe(StatusCodes.OK)
                expect(response.body).toBeDefined()
                expect(response.body.id).toBeDefined()
                expect(response.body.name).toBe('Test Unblu Credential')
                expect(response.body.workspaceId).toBe(unbluAccountId)
            })
        })

        describe('GET /api/v1/credentials - List credentials with JWT', () => {
            it('should list credentials for the authenticated workspace', async () => {
                const unbluAccountId = 'ffffffff-ffff-ffff-ffff-ffffffffffff'
                createdAccountIds.push(unbluAccountId)

                const token = generateUnbluToken({
                    unbluAccountId,
                    email: 'list-test@example.com'
                })

                const request = createUnbluJwtRequest(token)

                // Create a credential first
                await request.post('/api/v1/credentials').send({
                    name: 'List Test Credential',
                    credentialName: 'testCred',
                    plainDataObj: { key: 'value' }
                })

                // List credentials
                const response = await request.get('/api/v1/credentials')

                expect(response.status).toBe(StatusCodes.OK)
                expect(Array.isArray(response.body)).toBe(true)
                expect(response.body.length).toBeGreaterThan(0)
                expect(response.body[0].name).toBe('List Test Credential')
            })
        })

        describe('Workspace isolation', () => {
            it('should isolate data between different unbluAccountIds', async () => {
                const accountId1 = '11111111-2222-3333-4444-555555555555'
                const accountId2 = '66666666-7777-8888-9999-aaaaaaaaaaaa'
                createdAccountIds.push(accountId1, accountId2)

                const token1 = generateUnbluToken({
                    unbluAccountId: accountId1,
                    email: 'user1@example.com'
                })

                const token2 = generateUnbluToken({
                    unbluAccountId: accountId2,
                    email: 'user2@example.com'
                })

                const request1 = createUnbluJwtRequest(token1)
                const request2 = createUnbluJwtRequest(token2)

                // Create credential for user 1
                await request1.post('/api/v1/credentials').send({
                    name: 'User 1 Credential',
                    credentialName: 'user1Cred',
                    plainDataObj: { secret: 'user1secret' }
                })

                // Create credential for user 2
                await request2.post('/api/v1/credentials').send({
                    name: 'User 2 Credential',
                    credentialName: 'user2Cred',
                    plainDataObj: { secret: 'user2secret' }
                })

                // User 1 should only see their credential
                const response1 = await request1.get('/api/v1/credentials')
                expect(response1.body.length).toBe(1)
                expect(response1.body[0].name).toBe('User 1 Credential')

                // User 2 should only see their credential
                const response2 = await request2.get('/api/v1/credentials')
                expect(response2.body.length).toBe(1)
                expect(response2.body[0].name).toBe('User 2 Credential')
            })
        })

        describe('Idempotency', () => {
            it('should return same user on subsequent requests', async () => {
                const unbluAccountId = 'bbbbbbbb-cccc-dddd-eeee-ffffffffffff'
                createdAccountIds.push(unbluAccountId)

                const token = generateUnbluToken({
                    unbluAccountId,
                    email: 'idempotent@example.com'
                })

                const request = createUnbluJwtRequest(token)

                // First request creates user
                await request.get('/api/v1/chatflows').expect(StatusCodes.OK)

                // Get user count
                const users1 = await dataSource.getRepository(User).find({ where: { id: unbluAccountId } })
                expect(users1.length).toBe(1)

                // Second request should not create duplicate
                await request.get('/api/v1/chatflows').expect(StatusCodes.OK)

                // User count should still be 1
                const users2 = await dataSource.getRepository(User).find({ where: { id: unbluAccountId } })
                expect(users2.length).toBe(1)
            })
        })

        describe('Workspace creation restriction', () => {
            it('should reject workspace creation for Unblu JWT auth', async () => {
                const unbluAccountId = '12121212-1212-1212-1212-121212121212'
                createdAccountIds.push(unbluAccountId)

                const token = generateUnbluToken({
                    unbluAccountId,
                    email: 'workspace-test@example.com',
                    name: 'Workspace Test User'
                })

                const request = createUnbluJwtRequest(token)

                // Try to create a new workspace - should be forbidden
                const response = await request.post('/api/v1/workspace').send({
                    name: 'New Workspace',
                    organizationId: unbluAccountId
                })

                expect(response.status).toBe(StatusCodes.FORBIDDEN)
                expect(response.body.message).toContain('Workspace creation is disabled for Unblu JWT authentication')
            })
        })
    })
}
