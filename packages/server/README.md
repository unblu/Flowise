<!-- markdownlint-disable MD030 -->

# Flowise

English | [中文](./README-ZH.md)

<h3>Build AI Agents, Visually</h3>

![Flowise](https://github.com/FlowiseAI/Flowise/blob/main/images/flowise_agentflow.gif?raw=true)

## ⚡Quick Start

1. Install Flowise
    ```bash
    npm install -g flowise
    ```
2. Start Flowise

    ```bash
    npx flowise start
    ```

3. Open [http://localhost:3000](http://localhost:3000)

## 🌱 Env Variables

Flowise support different environment variables to configure your instance. You can specify the following variables in the `.env` file inside `packages/server` folder. Read [more](https://github.com/FlowiseAI/Flowise/blob/main/CONTRIBUTING.md#-env-variables)

You can also specify the env variables when using `npx`. For example:

```
npx flowise start --PORT=3000 --DEBUG=true
```

## 📖 Tests

Flowise has comprehensive test coverage across all packages using Vitest for unit tests and Playwright for E2E testing.

### Prerequisites

- Node.js 18.15.0+, 20.x, 22.x, or 24.x (LTS recommended)
- The project uses `.nvmrc` to automatically switch to the correct Node version

### Running All Tests

From the project root, you can run tests across all packages:

```sh
cd Flowise

# Run all tests once (server, UI, components)
pnpm test

# Run all tests in watch mode
pnpm test:watch

# Run all tests with interactive UI
pnpm test:ui

# Run all tests with coverage
pnpm test:coverage
```

### Backend (Server) Tests

We use [Vitest](https://vitest.dev/) for backend unit and integration tests. The test suite covers API routes, services, and utilities with an in-memory SQLite database.

```sh
cd Flowise/packages/server

# Run backend tests once
pnpm test

# Watch mode (re-runs on changes)
pnpm test:watch

# Interactive UI
pnpm test:ui

# With coverage report
pnpm test:coverage
```

**Test Configuration:**
- Framework: Vitest
- Database: In-memory SQLite (`:memory:`)
- Test timeout: 6 minutes per test
- Test files: Organized in `test/index.test.ts`
- Config: `vitest.config.mts`

### Frontend (UI) Tests

The UI package uses [Vitest](https://vitest.dev/) with React Testing Library for component testing.

```sh
cd Flowise/packages/ui

# Run UI tests
pnpm test

# Watch mode
pnpm test:watch

# Interactive UI
pnpm test:ui

# Coverage report
pnpm test:coverage
```

### Components Tests

Component library tests use [Vitest](https://vitest.dev/) to test individual node components.

```sh
cd Flowise/packages/components

# Run component tests
pnpm test

# Watch mode
pnpm test:watch

# Interactive UI
pnpm test:ui

# Coverage report
pnpm test:coverage
```

### E2E Tests

We use [Playwright](https://playwright.dev/) for end-to-end testing. These tests run against a real browser and test the entire application flow.

**From project root:**

```sh
cd Flowise

# Run all E2E tests
pnpm e2e

# Run with Playwright UI (recommended for debugging)
pnpm e2e:ui

# Run in headed mode (see browser)
pnpm e2e:headed

# Debug mode (step through tests)
pnpm e2e:debug
```

**Directly from E2E package:**

```sh
cd Flowise/e2e

# Run on all browsers (chromium, firefox, webkit)
pnpm test

# Run on specific browser
pnpm test:chromium
pnpm test:firefox
pnpm test:webkit

# Interactive UI mode
pnpm test:ui

# Headed mode
pnpm test:headed

# Debug mode
pnpm test:debug
```

**E2E Test Configuration:**
- Framework: Playwright
- Browsers: Chromium, Firefox, WebKit
- Config: `playwright.config.ts`
- Tests: Located in `e2e/tests/`

## 📖 Documentation

[Flowise Docs](https://docs.flowiseai.com/)

## 🌐 Self Host

-   [AWS](https://docs.flowiseai.com/deployment/aws)
-   [Azure](https://docs.flowiseai.com/deployment/azure)
-   [Digital Ocean](https://docs.flowiseai.com/deployment/digital-ocean)
-   [GCP](https://docs.flowiseai.com/deployment/gcp)
-   <details>
      <summary>Others</summary>

    -   [Railway](https://docs.flowiseai.com/deployment/railway)

        [![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/pn4G8S?referralCode=WVNPD9)

    -   [Render](https://docs.flowiseai.com/deployment/render)

        [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://docs.flowiseai.com/deployment/render)

    -   [HuggingFace Spaces](https://docs.flowiseai.com/deployment/hugging-face)

        <a href="https://huggingface.co/spaces/FlowiseAI/Flowise"><img src="https://huggingface.co/datasets/huggingface/badges/raw/main/open-in-hf-spaces-sm.svg" alt="HuggingFace Spaces"></a>

    -   [Elestio](https://elest.io/open-source/flowiseai)

        [![Deploy on Elestio](https://elest.io/images/logos/deploy-to-elestio-btn.png)](https://elest.io/open-source/flowiseai)

    -   [Sealos](https://cloud.sealos.io/?openapp=system-template%3FtemplateName%3Dflowise)

        [![](https://raw.githubusercontent.com/labring-actions/templates/main/Deploy-on-Sealos.svg)](https://cloud.sealos.io/?openapp=system-template%3FtemplateName%3Dflowise)

    -   [RepoCloud](https://repocloud.io/details/?app_id=29)

        [![Deploy on RepoCloud](https://d16t0pc4846x52.cloudfront.net/deploy.png)](https://repocloud.io/details/?app_id=29)

      </details>

## ☁️ Flowise Cloud

[Get Started with Flowise Cloud](https://flowiseai.com/)

## 🙋 Support

Feel free to ask any questions, raise problems, and request new features in [discussion](https://github.com/FlowiseAI/Flowise/discussions)

## 🙌 Contributing

See [contributing guide](https://github.com/FlowiseAI/Flowise/blob/master/CONTRIBUTING.md). Reach out to us at [Discord](https://discord.gg/jbaHfsRVBW) if you have any questions or issues.

## 📄 License

Source code in this repository is made available under the [Apache License Version 2.0](https://github.com/FlowiseAI/Flowise/blob/master/LICENSE.md).
