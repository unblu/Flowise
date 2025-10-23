import { test, expect } from '@playwright/test'

/**
 * Basic smoke test to verify the application loads
 */
test.describe('Flowise Application', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const currentUrl = page.url()

    // If we're on organization-setup, create organization
    if (currentUrl.includes('organization-setup')) {
      await page.fill('input[placeholder="John Doe"]', 'Test Admin')
      await page.fill('input[placeholder="user@company.com"]', 'admin@test.com')

      const passwordInputs = await page.locator('input[type="password"]').all()
      await passwordInputs[0].fill('TestPass123!')
      await passwordInputs[1].fill('TestPass123!')

      await page.click('button:has-text("Sign Up")')
      await page.waitForURL(/^(?!.*organization-setup).*$/, { timeout: 10000 })
    }
    // If we're on signin, login
    else if (currentUrl.includes('signin')) {
      await page.fill('input[placeholder="user@company.com"]', 'admin@test.com')
      await page.fill('input[type="password"]', 'TestPass123!')
      await page.click('button:has-text("Login")')
      await page.waitForLoadState('networkidle')
    }
  })

  test('should load the home page', async ({ page }) => {
    // beforeEach already navigated and logged in
    // Check that we can see some content
    await expect(page).toHaveTitle(/Flowise/i)

    // Take a screenshot for visual verification
    await page.screenshot({ path: 'screenshots/home-page.png', fullPage: true })
  })

  test('should have navigation elements', async ({ page }) => {
    // beforeEach already navigated and logged in
    // Check for navigation sidebar with Chatflows button
    const chatflowsButton = page.getByRole('button', { name: 'Chatflows' })
    await expect(chatflowsButton).toBeVisible()

    // Check for other navigation elements
    const agentflowsButton = page.getByRole('button', { name: 'Agentflows' })
    await expect(agentflowsButton).toBeVisible()

    // Check for Tools button
    const toolsButton = page.getByRole('button', { name: 'Tools' })
    await expect(toolsButton).toBeVisible()
  })
})
