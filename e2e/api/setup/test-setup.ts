/**
 * Test setup file - runs in test process context.
 *
 * Note: Database cleanup between tests is currently disabled because
 * globalSetup runs in a separate process. For now, tests share state.
 *
 * TODO: Implement HTTP-based cleanup endpoint or use different approach
 */

// Increase timeout for E2E tests
jest.setTimeout(30000)
