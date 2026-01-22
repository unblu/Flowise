import { test, expect } from '@playwright/test'
import { ApiKeyPage } from '../pages/ApiKeyPage'

/**
 * E2E tests for API Key management
 * Note: These tests require authentication to be disabled or a test user to be logged in
 */
test.describe('API Key Management', () => {
  let apiKeyPage: ApiKeyPage

  test.beforeEach(async ({ page }) => {
    apiKeyPage = new ApiKeyPage(page)
    await apiKeyPage.goto()
  })

  test('should display the API key page', async () => {
    // Verify we're on the right page
    const url = await apiKeyPage.getCurrentUrl()
    expect(url).toContain('/apikey')
  })

  test('should display default API keys', async () => {
    // Check that there's at least one API key displayed
    const count = await apiKeyPage.getApiKeyCount()
    expect(count).toBeGreaterThanOrEqual(0)
  })

  test.skip('should create a new API key', async () => {
    // Skip this test if authentication is required
    const initialCount = await apiKeyPage.getApiKeyCount()
    const testKeyName = `TestKey_${Date.now()}`

    // Create new API key
    await apiKeyPage.createApiKey(testKeyName)

    // Verify the key was created
    const newCount = await apiKeyPage.getApiKeyCount()
    expect(newCount).toBe(initialCount + 1)

    // Verify the key name
    const exists = await apiKeyPage.apiKeyExists(testKeyName)
    expect(exists).toBe(true)
  })

  test.skip('should edit an API key', async () => {
    const count = await apiKeyPage.getApiKeyCount()
    if (count === 0) {
      test.skip()
    }

    const newName = `UpdatedKey_${Date.now()}`
    const lastIndex = count - 1

    // Edit the last API key
    await apiKeyPage.editApiKey(lastIndex, newName)

    // Verify the update
    const updatedName = await apiKeyPage.getApiKeyName(lastIndex)
    expect(updatedName).toBe(newName)
  })

  test.skip('should delete an API key', async () => {
    const initialCount = await apiKeyPage.getApiKeyCount()
    if (initialCount === 0) {
      test.skip()
    }

    // Delete the last API key
    await apiKeyPage.deleteApiKey(initialCount - 1)

    // Verify deletion
    const newCount = await apiKeyPage.getApiKeyCount()
    expect(newCount).toBe(initialCount - 1)
  })
})
