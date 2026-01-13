import { test, expect, Page } from '@playwright/test'
import { TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD } from 'e2e-infrastructure'

async function handleOrganizationSetup(page: Page): Promise<void> {
  await page.fill('input[placeholder="John Doe"]', 'Test Admin')
  await page.fill('input[placeholder="user@company.com"]', TEST_ADMIN_EMAIL)

  const passwordInputs = await page.locator('input[type="password"]').all()
  await passwordInputs[0].fill(TEST_ADMIN_PASSWORD)
  await passwordInputs[1].fill(TEST_ADMIN_PASSWORD)

  await page.click('button:has-text("Sign Up")')
  await page.waitForURL(/^(?!.*organization-setup).*$/, { timeout: 10000 })
}

async function handleSignIn(page: Page): Promise<void> {
  const emailInput = page.locator('input[placeholder="user@company.com"]')
  await emailInput.waitFor({ state: 'visible' })
  await emailInput.fill(TEST_ADMIN_EMAIL)

  const passwordInput = page.locator('input[type="password"]')
  await passwordInput.fill(TEST_ADMIN_PASSWORD)

  await page.click('button:has-text("Login")')
  await page.waitForURL(/^(?!.*signin).*$/, { timeout: 10000 })
}

test.describe('Flowise Application', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const currentUrl = page.url()
    if (currentUrl.includes('organization-setup')) {
      await handleOrganizationSetup(page)
    } else if (currentUrl.includes('signin')) {
      await handleSignIn(page)
    }
  })

  test('should load the home page', async ({ page }) => {
    await expect(page).toHaveTitle(/Flowise/i)
    await page.screenshot({ path: 'screenshots/home-page.png', fullPage: true })
  })

  test('should have navigation elements', async ({ page }) => {
    const chatflowsButton = page.getByRole('button', { name: 'Chatflows' })
    await expect(chatflowsButton).toBeVisible()

    const agentflowsButton = page.getByRole('button', { name: 'Agentflows' })
    await expect(agentflowsButton).toBeVisible()

    const toolsButton = page.getByRole('button', { name: 'Tools' })
    await expect(toolsButton).toBeVisible()
  })
})
