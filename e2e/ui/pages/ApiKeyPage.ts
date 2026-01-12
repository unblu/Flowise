import { Page, Locator } from '@playwright/test'
import { BasePage } from './BasePage'

/**
 * Page Object Model for API Key management page
 */
export class ApiKeyPage extends BasePage {
  // Locators
  readonly createButton: Locator
  readonly keyNameInput: Locator
  readonly confirmCreateButton: Locator
  readonly confirmEditButton: Locator
  readonly confirmDeleteButton: Locator
  readonly table: Locator
  readonly tableRows: Locator

  constructor(page: Page) {
    super(page)

    // Initialize locators
    this.createButton = page.locator('#btn_createApiKey')
    this.keyNameInput = page.locator('#keyName')
    this.confirmCreateButton = page.locator('#btn_confirmAddingApiKey')
    this.confirmEditButton = page.locator('#btn_confirmEditingApiKey')
    this.table = page.locator('table.MuiTable-root tbody')
    this.tableRows = this.table.locator('tr')
    this.confirmDeleteButton = page.locator('.MuiDialog-scrollPaper .MuiDialogActions-spacing button').last()
  }

  /**
   * Navigate to API Key page
   */
  async goto() {
    await this.page.goto('/apikey')
    await this.waitForLoad()
  }

  /**
   * Create a new API key
   */
  async createApiKey(name: string) {
    await this.createButton.click()
    await this.keyNameInput.fill(name)
    await this.confirmCreateButton.click()
    await this.page.waitForTimeout(500) // Wait for creation to complete
  }

  /**
   * Edit an existing API key
   */
  async editApiKey(index: number, newName: string) {
    const editButton = this.tableRows.nth(index).locator('td').nth(4).locator('button')
    await editButton.click()
    await this.keyNameInput.clear()
    await this.keyNameInput.fill(newName)
    await this.confirmEditButton.click()
    await this.page.waitForTimeout(500)
  }

  /**
   * Delete an API key
   */
  async deleteApiKey(index: number) {
    const deleteButton = this.tableRows.nth(index).locator('td').nth(5).locator('button')
    await deleteButton.click()
    await this.confirmDeleteButton.click()
    await this.page.waitForTimeout(500)
  }

  /**
   * Get the total count of API keys
   */
  async getApiKeyCount(): Promise<number> {
    return await this.tableRows.count()
  }

  /**
   * Get the name of an API key at a specific index
   */
  async getApiKeyName(index: number): Promise<string> {
    const name = await this.tableRows.nth(index).locator('td').first().textContent()
    return name?.trim() || ''
  }

  /**
   * Check if an API key exists by name
   */
  async apiKeyExists(name: string): Promise<boolean> {
    const count = await this.getApiKeyCount()
    for (let i = 0; i < count; i++) {
      const keyName = await this.getApiKeyName(i)
      if (keyName === name) {
        return true
      }
    }
    return false
  }
}
