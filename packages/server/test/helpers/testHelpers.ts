/**
 * Test Helper Functions and Constants
 */

// Test IDs that match the fixtures - using valid UUIDs
// NOTE: These are now imported from fixtures/baseFixtures.ts
import { BASE_TEST_IDS } from '../fixtures/baseFixtures'

export const TEST_IDS = BASE_TEST_IDS

// Export for convenience (backwards compatibility)
export const { organizationId, workspaceId, userId, adminRoleId: roleId } = BASE_TEST_IDS
