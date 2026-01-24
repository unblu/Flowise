# README

## 🛠️ Tools

### TypeScript Language Server for Claude Code

Claude Code supports LSP (Language Server Protocol) integration to provide IDE-like code intelligence features.

#### Installation

1. **Enable LSP Support:**

   Set the environment variable to enable LSP tools:

   ```bash
   # Temporary (single session)
   ENABLE_LSP_TOOL=1 claude

   # Permanent (add to ~/.bashrc or ~/.zshrc)
   export ENABLE_LSP_TOOL=1
   ```

2. **Install vtsls globally:**

   ```bash
   npm install -g @vtsls/language-server typescript
   ```

   Ensure the `vtsls` executable is accessible in your PATH.

3. **Add the Plugin Marketplace:**

   Run Claude Code and execute:

   ```
   /plugin marketplace add boostvolt/claude-code-lsps
   ```

4. **Install the vtsls Plugin:**

   ```
   /plugin install vtsls@claude-code-lsps
   ```

   Or use the interactive method:
   - Type `/plugins`
   - Tab to "Marketplaces"
   - Enter the `claude-code-lsps` marketplace
   - Choose "Browse plugins"
   - Select vtsls with spacebar
   - Press "i" to install

5. **Restart Claude Code**

#### Available LSP Operations

| Operation | Description |
|-----------|-------------|
| `goToDefinition` | Find where a symbol (function, variable, class) is defined |
| `findReferences` | Find all locations where a symbol is used |
| `hover` | Show documentation and type information for a symbol |
| `documentSymbol` | List all symbols in a file (functions, classes, interfaces) |
| `workspaceSymbol` | Search for symbols across the entire workspace |
| `goToImplementation` | Find implementations of interfaces or abstract methods |
| `prepareCallHierarchy` | Prepare call hierarchy for a function |
| `incomingCalls` | Show all functions that call a specific function |
| `outgoingCalls` | Show all functions called by a specific function |

#### Example Usage in Claude Code

```
# Find definition of a function
LSP goToDefinition in src/index.ts line 42, column 15

# Find all references to a symbol
LSP findReferences in src/services/auth.ts line 100, column 20

# Show type information
LSP hover in src/utils/helper.ts line 25, column 10
```

#### Prerequisites

- Node.js >= 18.x
- npm or pnpm
- A TypeScript/JavaScript project with `tsconfig.json`

#### Troubleshooting

- **LSP Server not found:** Ensure `@vtsls/language-server` is installed globally and `vtsls` is in your PATH
- **No results:** Check if the project has a valid `tsconfig.json`
- **Slow responses:** For large projects, the first request may take longer as the server builds the project index
- **Plugin not working:** Try running `npx tweakcc --apply` to patch Claude Code for better LSP support

#### Resources

- [boostvolt/claude-code-lsps](https://github.com/boostvolt/claude-code-lsps) - Plugin Marketplace with LSP servers
- [Claude Code Plugins Reference](https://code.claude.com/docs/en/plugins-reference) - Official documentation

---

## 🧪 E2E Tests

### Overview

The E2E test suite uses **Testcontainers** to spin up isolated infrastructure (PostgreSQL, Redis, Qdrant, Ollama) and runs tests against a real Flowise server instance.

There are two test suites:
- **UI Tests** (`e2e/ui`): Playwright-based browser tests
- **API Tests** (`e2e/api`): Jest-based API endpoint tests

### Prerequisites

- **Docker**: Required for Testcontainers (PostgreSQL, Redis, Qdrant, Ollama)
- **Node.js**: >= 18.x
- **pnpm**: Package manager

### LLM Provider Configuration

E2E tests support two LLM providers:

| Provider | When Used | Speed | Requirements |
|----------|-----------|-------|--------------|
| **OpenAI** | If `OPENAI_API_KEY` is set | ⚡ Fast | API key with credits |
| **Ollama** | Fallback (no API key) | 🐢 Slower | Docker (auto-started) |

```bash
# Use OpenAI (recommended for faster tests)
export OPENAI_API_KEY=sk-...

# Or let it use Ollama (no setup needed, just Docker)
unset OPENAI_API_KEY
```

### Running E2E Tests

#### Quick Start

```bash
# Build first (required)
pnpm build

# Run all API tests (both with and without Redis)
pnpm e2e:api

# Run all UI tests (Playwright)
pnpm e2e
```

#### API Test Configurations

| Command | Description | Infrastructure |
|---------|-------------|----------------|
| `pnpm e2e:api` | Run all API tests | PostgreSQL → Redis → Qdrant → LLM |
| `pnpm e2e:api:redis` | Tests requiring Redis | PostgreSQL + Redis + Qdrant + LLM |
| `pnpm e2e:api:no-redis` | Tests without Redis | PostgreSQL + LLM only |

#### UI Test Configurations

| Command | Description |
|---------|-------------|
| `pnpm e2e` | Run all UI tests headless |
| `pnpm e2e:ui` | Run with Playwright UI |
| `pnpm e2e:headed` | Run in headed browser mode |
| `pnpm e2e:debug` | Run with Playwright debugger |

### Port Allocation

Each test suite uses dedicated ports to allow parallel execution:

| Service | API Suite | UI Suite |
|---------|-----------|----------|
| Flowise Server | 3001 | 3002 |
| PostgreSQL | 5434 | 5435 |
| Redis | 6380 | 6381 |
| Qdrant | 6334 | 6335 |
| Ollama (LLM) | 11434 | 11435 |
| Ollama (Embedding) | 11436 | 11437 |

### Troubleshooting

| Issue | Solution |
|-------|----------|
| Port already in use | Check for orphaned containers: `docker ps` and stop them |
| Ollama timeout | First run downloads models (~2GB). Be patient or use OpenAI |
| ESM/Jest errors | Don't import from `e2e-infrastructure` in test files (use local config) |
| Tests hang | Ensure Docker daemon is running |
