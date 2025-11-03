/**
 * Main exports for test fixtures
 *
 * This file provides both:
 * 1. Legacy functions (createTestFixtures, cleanupTestFixtures) for backward compatibility
 * 2. New fixture system (FixtureManager, baseFixture, resourceFixtures)
 */

// Export legacy functions for backward compatibility
export { createTestFixtures, cleanupTestFixtures, TestFixtures, TEST_USER_PASSWORD } from './legacy'

// Export new fixture system
export { FixtureManager, TestFixture, createFixtureManager, useFixtures } from './fixtureManager'
export { baseFixture, BaseFixtureData, BASE_TEST_IDS, TEST_USER_PASSWORD as BASE_TEST_PASSWORD } from './baseFixtures'
export {
    apiKeyFixture,
    variableFixture,
    documentStoreFixture,
    chatFlowFixture,
    agentFlowFixture,
    credentialFixture,
    type ApiKeyFixtureData,
    type VariableFixtureData,
    type DocumentStoreFixtureData,
    type ChatFlowFixtureData,
    type AgentFlowFixtureData,
    type CredentialFixtureData
} from './resourceFixtures'
