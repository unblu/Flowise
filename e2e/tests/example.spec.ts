import { test, expect } from '@playwright/test'

/**
 * Basic smoke test to verify the application loads
 */
test.describe('Flowise Application', () => {
  test('should load the home page', async ({ page }) => {
    // Navigate to the application
    await page.goto('/')

    // Wait for the page to load
    await page.waitForLoadState('networkidle')

    // Check that we can see some content
    await expect(page).toHaveTitle(/Flowise/i)

    // Take a screenshot for visual verification
    await page.screenshot({ path: 'screenshots/home-page.png', fullPage: true })
  })

  test('should have navigation elements', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    // Check for common navigation elements
    // Adjust these selectors based on your actual UI
    const sidebar = page.locator('aside, nav, [role="navigation"]').first()
    await expect(sidebar).toBeVisible()
  })
})
