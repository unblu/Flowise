import * as Server from '../src'
import logger from '../src/utils/logger'
import { organizationUserRouteTest } from './routes/v1/organization-user.route.test'
import { userRouteTest } from './routes/v1/user.route.test'
import { variablesRouteTest } from './routes/v1/variables.route.test'
import { documentStoreRouteTest } from './routes/v1/documentstore.route.test'
import { chatflowsRouteTest } from './routes/v1/chatflows.route.test'
import { credentialsRouteTest } from './routes/v1/credentials.route.test'
import { apiKeyRouteTest } from './routes/v1/apikey.route.test'
import { toolsRouteTest } from './routes/v1/tools.route.test'
import { assistantsRouteTest } from './routes/v1/assistants.route.test'
import { feedbackRouteTest } from './routes/v1/feedback.route.test'
import { leadsRouteTest } from './routes/v1/leads.route.test'
import { statsRouteTest } from './routes/v1/stats.route.test'
import { chatMessagesRouteTest } from './routes/v1/chat-messages.route.test'
import { predictionsRouteTest } from './routes/v1/predictions.route.test'
import { executionsRouteTest } from './routes/v1/executions.route.test'
import { upsertHistoryRouteTest } from './routes/v1/upsert-history.route.test'
import { marketplacesRouteTest } from './routes/v1/marketplaces.route.test'
import { nodesRouteTest } from './routes/v1/nodes.route.test'
import { vectorsRouteTest } from './routes/v1/vectors.route.test'
import { flowConfigRouteTest } from './routes/v1/flow-config.route.test'
import { apiKeyTest } from './utils/api-key.util.test'
import { chatflowsServiceTest } from './services/chatflows.service.test'
import { apiKeyServiceTest } from './services/apikey.service.test'
import { credentialsServiceTest } from './services/credentials.service.test'
import { agentflowServiceTest } from './services/agentflow.service.test'
import { agentflowHumanInputTest } from './services/agentflow-human-input.service.test'
import { subworkflowIntegrationTest } from './services/subworkflow-integration.service.test'
import { documentStoreServiceTest } from './services/documentstore.service.test'
import { variablesServiceTest } from './services/variables.service.test'
import { unbluBotStartServiceTest } from './services/unblu-bot-start.service.test'
import { utilsTest } from './utils/utils.test'
import { flowDataFilterTest } from './utils/FlowDataFilter.test'
import { buildChatflowTest } from './utils/buildChatflow.test'
import { conditionalRoutingTest } from './utils/langgraph/conditionalRouting.test'
import { annotationTest } from './utils/langgraph/annotation.test'
import { nodeFactoryTest } from './utils/langgraph/nodeFactory.test'
import { nativeBuilderTest } from './utils/langgraph/nativeBuilder.test'
import { nativeExecutorTest } from './utils/langgraph/nativeExecutor.test'
import { nodeStatusStreamerTest } from './utils/langgraph/nodeStatusStreamer.test'
import { statePersistenceTest } from './utils/langgraph/statePersistence.test'
import { graphCacheTest } from './utils/langgraph/graphCache.test'
import { subgraphInterruptTest } from './utils/langgraph/subgraphInterrupt.test'
import { unbluAuthMiddlewareTest } from './middlewares/unbluAuth.middleware.test'
import { proxyAssetRewriteMiddlewareTest, proxyApiRewriteMiddlewareTest } from './middlewares/proxyAssetRewrite.middleware.test'
import { unbluUserProvisioningServiceTest } from './unblu/services/unblu-user-provisioning.service.test'
import { unbluJwtApiTest } from './api/unblu-jwt-api.test'
import { i18nTest } from './utils/i18n.test'
import { createTestFixtures, cleanupTestFixtures } from './fixtures'

// ⏱️ Test timeout is configured in vitest.config.ts (360000ms = 6 minutes)

beforeAll(async () => {
    // 1. Start server with in-memory database (configured in vitest.config.mts)
    await Server.start()

    // 2. Get the server's DataSource
    const { getRunningExpressApp } = await import('../src/utils/getRunningExpressApp')
    const appServer = getRunningExpressApp()
    const dataSource = appServer.AppDataSource

    // 3. Create test fixtures in the server's database
    await createTestFixtures(dataSource)

    // 4. Wait a bit for initialization
    await new Promise((resolve) => setTimeout(resolve, 1000))
})

afterAll(async () => {
    const { getRunningExpressApp } = await import('../src/utils/getRunningExpressApp')

    try {
        // 1. Cleanup fixtures from server's database
        const appServer = getRunningExpressApp()
        const dataSource = appServer.AppDataSource
        await cleanupTestFixtures(dataSource)
    } catch (e) {
        // Ignore if already cleaned
    }

    // 2. Stop server (will also close database connection)
    try {
        await getRunningExpressApp().stopApp()
    } catch (e) {
        // Ignore if already stopped
    }
})

describe('Routes Test', () => {
    // Debug test to verify fixtures and authentication
    it('should have test fixtures and authentication should work', async () => {
        const { getRunningExpressApp } = await import('../src/utils/getRunningExpressApp')
        const appServer = getRunningExpressApp()
        const dataSource = appServer.AppDataSource

        const { User } = await import('../src/unblu/database/entities/user.entity')
        const { Role, GeneralRole } = await import('../src/unblu/database/entities/role.entity')
        const { WorkspaceUser } = await import('../src/unblu/database/entities/workspace-user.entity')

        // Check user exists
        const user = await dataSource.getRepository(User).findOne({ where: { email: 'test@example.com' } })
        expect(user).toBeDefined()
        logger.debug({ id: user?.id, email: user?.email, status: user?.status }, '✅ User found')

        // Check OWNER role exists
        const ownerRole = await dataSource.getRepository(Role).findOne({ where: { name: GeneralRole.OWNER, organizationId: null } })
        expect(ownerRole).toBeDefined()
        logger.debug({ id: ownerRole?.id, name: ownerRole?.name }, '✅ OWNER role found')

        // Check WorkspaceUser exists
        const workspaceUser = await dataSource.getRepository(WorkspaceUser).find({ relations: ['workspace', 'role'] })
        expect(workspaceUser.length).toBeGreaterThan(0)
        logger.debug({ count: workspaceUser.length }, '✅ WorkspaceUser found')

        // Try to login
        const supertest = (await import('supertest')).default
        const { TEST_USER_PASSWORD } = await import('./fixtures')

        const response = await supertest(appServer.app)
            .post('/api/v1/auth/login')
            .send({
                email: 'test@example.com',
                password: TEST_USER_PASSWORD
            })

        logger.debug({ status: response.status }, 'Login response status')
        logger.debug({ body: response.body }, 'Login response body')

        if (response.status !== 200) {
            logger.error('❌ Login failed!')
        } else {
            logger.debug('✅ Login successful!')
        }

        expect(response.status).toBe(200)
    })

    userRouteTest()
    organizationUserRouteTest()
    variablesRouteTest()
    documentStoreRouteTest()
    chatflowsRouteTest()
    credentialsRouteTest()
    apiKeyRouteTest()
    toolsRouteTest()
    assistantsRouteTest()
    feedbackRouteTest()
    leadsRouteTest()
    statsRouteTest()
    chatMessagesRouteTest()
    predictionsRouteTest()
    executionsRouteTest()
    upsertHistoryRouteTest()
    marketplacesRouteTest()
    nodesRouteTest()
    vectorsRouteTest()
    flowConfigRouteTest()
})

describe('Services Test', () => {
    chatflowsServiceTest()
    apiKeyServiceTest()
    credentialsServiceTest()
    agentflowServiceTest()
    agentflowHumanInputTest()
    subworkflowIntegrationTest()
    documentStoreServiceTest()
    variablesServiceTest()
    unbluUserProvisioningServiceTest()
    unbluBotStartServiceTest()
})

describe('Utils Test', () => {
    apiKeyTest()
    utilsTest()
    flowDataFilterTest()
    buildChatflowTest()
    i18nTest()
})

describe('Middlewares Test', () => {
    unbluAuthMiddlewareTest()
    proxyAssetRewriteMiddlewareTest()
    proxyApiRewriteMiddlewareTest()
})

describe('Unblu JWT API Test', () => {
    unbluJwtApiTest()
})

describe('LangGraph Test', () => {
    conditionalRoutingTest()
    annotationTest()
    nodeFactoryTest()
    nativeBuilderTest()
    nativeExecutorTest()
    nodeStatusStreamerTest()
    statePersistenceTest()
    graphCacheTest()
    subgraphInterruptTest()
    i18nTest()
})
