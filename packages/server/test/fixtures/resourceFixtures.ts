import { DataSource } from 'typeorm'
import { Variable } from '../../src/database/entities/Variable'
import { ApiKey } from '../../src/database/entities/ApiKey'
import { DocumentStore } from '../../src/database/entities/DocumentStore'
import { ChatFlow } from '../../src/database/entities/ChatFlow'
import { Credential } from '../../src/database/entities/Credential'
import { generateAPIKey } from '../../src/utils/apiKey'
import { TestFixture } from './fixtureManager'
import { BASE_TEST_IDS } from './baseFixtures'

/**
 * API Key Fixtures
 */
export interface ApiKeyFixtureData {
    apiKeys: ApiKey[]
}

export const apiKeyFixture: TestFixture = {
    async setup(dataSource: DataSource): Promise<ApiKeyFixtureData> {
        const apiKeys: ApiKey[] = []

        // Create 2 test API keys
        for (let i = 1; i <= 2; i++) {
            const apiKey = new ApiKey()
            apiKey.id = `api-key-test-${i}`
            apiKey.keyName = `Test API Key ${i}`
            apiKey.apiKey = generateAPIKey()
            apiKey.apiSecret = generateAPIKey()
            apiKey.workspaceId = BASE_TEST_IDS.workspaceId
            apiKey.createdDate = new Date()
            apiKey.updatedDate = new Date()

            await dataSource.getRepository(ApiKey).save(apiKey)
            apiKeys.push(apiKey)
        }

        return { apiKeys }
    },

    async cleanup(dataSource: DataSource, setupResult: ApiKeyFixtureData): Promise<void> {
        if (setupResult?.apiKeys) {
            for (const apiKey of setupResult.apiKeys) {
                await dataSource.getRepository(ApiKey).delete({ id: apiKey.id })
            }
        }
    }
}

/**
 * Variable Fixtures
 */
export interface VariableFixtureData {
    variables: Variable[]
}

export const variableFixture: TestFixture = {
    async setup(dataSource: DataSource): Promise<VariableFixtureData> {
        const variables: Variable[] = []

        // Create test variables
        const variableData = [
            { name: 'TEST_VAR_1', value: 'test-value-1', type: 'string' },
            { name: 'TEST_VAR_2', value: '42', type: 'number' },
            { name: 'TEST_VAR_3', value: 'true', type: 'boolean' }
        ]

        for (const data of variableData) {
            const variable = new Variable()
            variable.name = data.name
            variable.value = data.value
            variable.type = data.type
            variable.workspaceId = BASE_TEST_IDS.workspaceId
            variable.createdDate = new Date()
            variable.updatedDate = new Date()

            await dataSource.getRepository(Variable).save(variable)
            variables.push(variable)
        }

        return { variables }
    },

    async cleanup(dataSource: DataSource, setupResult: VariableFixtureData): Promise<void> {
        if (setupResult?.variables) {
            for (const variable of setupResult.variables) {
                await dataSource.getRepository(Variable).delete({ id: variable.id })
            }
        }
    }
}

/**
 * Document Store Fixtures
 */
export interface DocumentStoreFixtureData {
    documentStores: DocumentStore[]
}

export const documentStoreFixture: TestFixture = {
    async setup(dataSource: DataSource): Promise<DocumentStoreFixtureData> {
        const documentStores: DocumentStore[] = []

        // Create test document stores
        for (let i = 1; i <= 2; i++) {
            const docStore = new DocumentStore()
            docStore.name = `Test Document Store ${i}`
            docStore.description = `Test description ${i}`
            docStore.workspaceId = BASE_TEST_IDS.workspaceId
            docStore.createdDate = new Date()
            docStore.updatedDate = new Date()

            await dataSource.getRepository(DocumentStore).save(docStore)
            documentStores.push(docStore)
        }

        return { documentStores }
    },

    async cleanup(dataSource: DataSource, setupResult: DocumentStoreFixtureData): Promise<void> {
        if (setupResult?.documentStores) {
            for (const docStore of setupResult.documentStores) {
                await dataSource.getRepository(DocumentStore).delete({ id: docStore.id })
            }
        }
    }
}

/**
 * ChatFlow Fixtures
 */
export interface ChatFlowFixtureData {
    chatFlows: ChatFlow[]
}

export const chatFlowFixture: TestFixture = {
    async setup(dataSource: DataSource): Promise<ChatFlowFixtureData> {
        const chatFlows: ChatFlow[] = []

        // Create test chatflows
        for (let i = 1; i <= 2; i++) {
            const chatFlow = new ChatFlow()
            chatFlow.name = `Test ChatFlow ${i}`
            chatFlow.deployed = false
            chatFlow.isPublic = false
            chatFlow.apikeyid = null
            chatFlow.chatbotConfig = '{}'
            chatFlow.apiConfig = '{}'
            chatFlow.analytic = '{}'
            chatFlow.speechToText = '{}'
            chatFlow.category = 'Test'
            chatFlow.workspaceId = BASE_TEST_IDS.workspaceId
            chatFlow.createdDate = new Date()
            chatFlow.updatedDate = new Date()

            await dataSource.getRepository(ChatFlow).save(chatFlow)
            chatFlows.push(chatFlow)
        }

        return { chatFlows }
    },

    async cleanup(dataSource: DataSource, setupResult: ChatFlowFixtureData): Promise<void> {
        if (setupResult?.chatFlows) {
            for (const chatFlow of setupResult.chatFlows) {
                await dataSource.getRepository(ChatFlow).delete({ id: chatFlow.id })
            }
        }
    }
}

/**
 * AgentFlow Fixtures
 * Note: AgentFlows are actually ChatFlow entities with type = AGENTFLOW
 * Use chatFlowFixture for AgentFlow tests
 */
export interface AgentFlowFixtureData {
    agentFlows: ChatFlow[]
}

export const agentFlowFixture: TestFixture = {
    async setup(dataSource: DataSource): Promise<AgentFlowFixtureData> {
        const agentFlows: ChatFlow[] = []

        // Create test agentflows (using ChatFlow entity with AGENTFLOW type)
        for (let i = 1; i <= 2; i++) {
            const agentFlow = new ChatFlow()
            agentFlow.name = `Test AgentFlow ${i}`
            agentFlow.deployed = false
            agentFlow.isPublic = false
            agentFlow.apikeyid = null
            agentFlow.chatbotConfig = '{}'
            agentFlow.apiConfig = '{}'
            agentFlow.analytic = '{}'
            agentFlow.speechToText = '{}'
            agentFlow.category = 'Test'
            agentFlow.type = 'AGENTFLOW' as any
            agentFlow.workspaceId = BASE_TEST_IDS.workspaceId
            agentFlow.createdDate = new Date()
            agentFlow.updatedDate = new Date()

            await dataSource.getRepository(ChatFlow).save(agentFlow)
            agentFlows.push(agentFlow)
        }

        return { agentFlows }
    },

    async cleanup(dataSource: DataSource, setupResult: AgentFlowFixtureData): Promise<void> {
        if (setupResult?.agentFlows) {
            for (const agentFlow of setupResult.agentFlows) {
                await dataSource.getRepository(ChatFlow).delete({ id: agentFlow.id })
            }
        }
    }
}

/**
 * Credential Fixtures
 */
export interface CredentialFixtureData {
    credentials: Credential[]
}

export const credentialFixture: TestFixture = {
    async setup(dataSource: DataSource): Promise<CredentialFixtureData> {
        const credentials: Credential[] = []

        // Create test credentials
        const credentialData = [
            { name: 'Test Credential 1', credentialName: 'testCred1' },
            { name: 'Test Credential 2', credentialName: 'testCred2' }
        ]

        for (const data of credentialData) {
            const credential = new Credential()
            credential.name = data.name
            credential.credentialName = data.credentialName
            credential.encryptedData = JSON.stringify({ apiKey: 'test-encrypted-key' })
            credential.workspaceId = BASE_TEST_IDS.workspaceId
            credential.createdDate = new Date()
            credential.updatedDate = new Date()

            await dataSource.getRepository(Credential).save(credential)
            credentials.push(credential)
        }

        return { credentials }
    },

    async cleanup(dataSource: DataSource, setupResult: CredentialFixtureData): Promise<void> {
        if (setupResult?.credentials) {
            for (const credential of setupResult.credentials) {
                await dataSource.getRepository(Credential).delete({ id: credential.id })
            }
        }
    }
}
