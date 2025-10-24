# Flowise E2E Tests

End-to-end tests for the Flowise application using Playwright.

## Setup

Install dependencies:
```bash
cd e2e
pnpm install
pnpm run install-browsers
```

**Note:** The tests will automatically start both the backend server (port 3000) and frontend UI (port 8080) before running. If you already have these running, Playwright will reuse the existing servers.

## Running Tests

Run all tests:
```bash
pnpm test
```

Run tests in UI mode (recommended for development):
```bash
pnpm test:ui
```

Run tests in headed mode (see browser):
```bash
pnpm test:headed
```

Run specific browser:
```bash
pnpm test:chromium
pnpm test:firefox
pnpm test:webkit
```

Debug tests:
```bash
pnpm test:debug
```

Generate test code:
```bash
pnpm codegen
```

View test report:
```bash
pnpm report
```

## Writing Tests

Tests are organized in the `tests/` directory by feature:
- `tests/apikey.spec.ts` - API key management tests
- `tests/example.spec.ts` - Basic smoke tests

Page objects are in the `pages/` directory:
- `pages/BasePage.ts` - Base page with common functionality
- `pages/ApiKeyPage.ts` - API key page object

## Test Structure

```typescript
import { test, expect } from '@playwright/test'
import { MyPage } from '../pages/MyPage'

test.describe('Feature Name', () => {
  test.beforeEach(async ({ page }) => {
    // Setup before each test
  })

  test('should do something', async ({ page }) => {
    // Test implementation
    const myPage = new MyPage(page)
    await myPage.goto()

    // Assertions
    expect(await myPage.getSomeValue()).toBe('expected')
  })
})
```

## Best Practices

1. Use Page Object Model for reusable page logic
2. Use meaningful test descriptions
3. Keep tests independent and isolated
4. Use `test.skip()` for tests that require authentication
5. Take screenshots on failure for debugging
6. Use data-testid attributes for stable selectors
7. Avoid hard-coded waits, use Playwright's auto-waiting

## CI/CD

Tests can be run in CI/CD pipelines:
```bash
CI=1 pnpm test
```

This will:
- Run tests in parallel with limited workers
- Retry failed tests twice
- Generate GitHub annotations for failures
- Skip tests that are marked with `test.only()`
