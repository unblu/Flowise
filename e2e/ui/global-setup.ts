import { chromium, FullConfig } from '@playwright/test'

/**
 * Global setup that runs once before all tests
 * Creates an organization and admin user in the fresh in-memory database
 */
async function globalSetup(config: FullConfig) {
  const { baseURL } = config.projects[0].use
  const browser = await chromium.launch()
  const page = await browser.newPage()

  try {
    console.log('Setting up test environment...')

    // Navigate to the application
    await page.goto(baseURL || 'http://localhost:8080')
    await page.waitForLoadState('networkidle')

    const currentUrl = page.url()

    if (currentUrl.includes('organization-setup')) {
      // First time setup - create organization
      console.log('Creating new organization...')

      await page.fill('input[placeholder="John Doe"]', 'Test Admin')
      await page.fill('input[placeholder="user@company.com"]', 'admin@test.com')

      const passwordInputs = await page.locator('input[type="password"]').all()
      await passwordInputs[0].fill('TestPass123!')
      await passwordInputs[1].fill('TestPass123!')

      await page.click('button:has-text("Sign Up")')
      await page.waitForURL(/^(?!.*organization-setup).*$/, { timeout: 10000 })

      console.log('✓ Organization created successfully')
    } else if (currentUrl.includes('signin')) {
      // Organization exists - login
      console.log('Logging in with test credentials...')

      await page.fill('input[placeholder="user@company.com"]', 'admin@test.com')
      await page.fill('input[type="password"]', 'TestPass123!')
      await page.click('button:has-text("Login")')
      await page.waitForURL(/chatflows|agentflows/, { timeout: 10000 })

      console.log('✓ Logged in successfully')
    } else {
      console.log('✓ Already authenticated')
    }
  } catch (error) {
    console.error('Failed to setup test environment:', error)
    throw error
  } finally {
    await browser.close()
  }
}

export default globalSetup
