# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## GitLab Project Information

| Property | Value |
|----------|-------|
| **Project ID** | `2036` |
| **Project Path** | `unblu/main/software-components/public-components/aria-orchestrator` |
| **Web URL** | https://gitlab.uops.cloud/unblu/main/software-components/public-components/aria-orchestrator |
| **Default Branch** | `main` |
| **Required Issue Label** | `Aria` |

**Important:** When creating GitLab issues, always add the `Aria` label.

## Project Overview

Flowise is an open-source, low-code platform for building AI agents and LLM applications visually. It's a monorepo built with TypeScript, using Express.js for the backend, React for the frontend, and a plugin-based architecture for third-party integrations.

## Repository Structure

This is a pnpm monorepo with the following packages:

- **`packages/server`** - Node.js backend (Express, TypeORM, JWT auth, queue processing)
- **`packages/ui`** - React frontend (Material-UI, React Flow for visual editing)
- **`packages/components`** - Third-party node integrations (LangChain, vector stores, LLMs, tools)
- **`packages/api-documentation`** - Auto-generated Swagger API documentation

## Development Commands

### Initial Setup
```bash
pnpm install          # Install all dependencies
pnpm build            # Build all packages (required before first run)
```

**Note:** If you encounter "JavaScript heap out of memory" during build, increase Node.js heap size:
```bash
export NODE_OPTIONS="--max-old-space-size=4096"  # macOS/Linux
```

### Development
```bash
pnpm dev              # Start in development mode (http://localhost:8080)
                      # Auto-reloads on changes to ui/ and server/
                      # For components/ changes, run `pnpm build` again
```

**Environment Files:**
- Create `packages/server/.env` (see `packages/server/.env.example`)
- Create `packages/ui/.env` and set `VITE_PORT=8080` (see example file)

### Production
```bash
pnpm build            # Build all packages
pnpm start            # Start production server (http://localhost:3000)
```

### Testing
```bash
pnpm test             # Run all tests across packages
pnpm test:watch       # Run tests in watch mode
pnpm test:coverage    # Generate coverage report
pnpm e2e              # Run e2e tests
pnpm e2e:ui           # Run e2e tests with Playwright UI
```

### Linting & Formatting
```bash
pnpm lint             # Lint all packages
pnpm lint-fix         # Auto-fix linting issues
pnpm format           # Format code with Prettier
```

### Database Management
```bash
# TypeORM migrations (from packages/server)
pnpm typeorm:migration-generate -- src/database/migrations/MigrationName
pnpm typeorm:migration-run
pnpm typeorm:migration-revert
```

### Testing Individual Packages
```bash
# Run tests for a specific package
pnpm --filter flowise test           # Server tests
pnpm --filter flowise-ui test        # UI tests
pnpm --filter flowise-components test # Component tests
```

## Architecture Overview

### Multi-Tenant Hierarchy
```
Organization (subscription/billing)
  └── Workspace (project/team container)
      ├── ChatFlows (AI workflows)
      ├── Credentials (API keys, OAuth tokens)
      ├── Variables (environment variables)
      ├── Tools, Assistants, Document Stores
      └── Workspace Users (with RBAC roles)
```

All data is isolated by `workspaceId`. API endpoints automatically filter by the authenticated user's active workspace.

### Backend Architecture (packages/server)

**Application Structure:**
```
src/index.ts                    # Main App class, Express setup
src/DataSource.ts               # TypeORM configuration
src/IdentityManager.ts          # Platform management (OSS/Enterprise/Cloud)
src/routes/                     # API route definitions
src/controllers/                # HTTP request handlers
src/services/                   # Business logic layer
src/database/entities/          # TypeORM entity definitions
src/middlewares/                # Express middleware (auth, security)
src/queue/                      # BullMQ job processing
src/unblu/                      # Unblu integration features (RBAC, SSO, multi-tenancy)
```

**Key Architectural Patterns:**
- **Middleware Stack:** Request → JWT/Unblu Auth → API Key Validation → RBAC → Controller → Service → Database
- **Repository Pattern:** TypeORM repositories for data access
- **Service Layer:** Business logic separation from controllers
- **Queue Processing:** BullMQ for async workload execution (predictions, vector upserts)

**Database Support:**
- SQLite (default for development)
- PostgreSQL (recommended for production)
- MySQL/MariaDB

**Authentication Methods (in order of precedence):**
1. **JWT Cookie Auth** - Primary auth for UI sessions (unblu/middleware/passport/)
2. **Unblu JWT Auth** - JWT-based identity propagation from Authorization header (middlewares/unbluAuth.ts)
   - Maps `accountId` from JWT to both `workspaceId` and `organizationId`
   - Requires `UNBLU_AUTH_ENABLED=true` and `UNBLU_JWT_SECRET` in .env
3. **API Key Auth** - Fallback for programmatic access (utils/validateKey.ts)

**Authorization:**
- Role-Based Access Control (RBAC) in `unblu/rbac/`
- 11 permission categories with 50+ granular permissions
- Permission checks via `checkPermission()` middleware

### Frontend Architecture (packages/ui)

**Stack:**
- React 18 with TypeScript
- Material-UI v5 (MUI) for components
- React Flow for visual workflow editor
- Redux Toolkit for state management
- React Router v6 for routing
- Vite for build tooling

**Key Directories:**
```
src/ui-component/          # Reusable UI components
src/views/                 # Page-level components
src/store/                 # Redux state management
src/api/                   # API client functions
```

### Components Architecture (packages/components)

**Plugin System:**
- All LLM integrations, vector stores, tools, and document loaders are implemented as nodes
- Each node exports a class extending base interfaces (`INode`, `ICommonObject`)
- Nodes are automatically discovered and loaded by the server's `NodesPool`

**Key Files:**
```
src/nodes/                 # Node implementations (100+ integrations)
src/handler.ts             # Core execution engine for chatflows
src/agents.ts              # Agent-based flow execution
src/utils.ts               # Shared utility functions
src/Interface.ts           # TypeScript interfaces for nodes
```

**Adding New Components:**
1. Create a new class in `src/nodes/<category>/`
2. Implement required interfaces (label, description, inputs, outputs, init)
3. Run `pnpm build` in components package to regenerate
4. Restart server to pick up new node

## Configuration

### Critical Environment Variables

**Server (packages/server/.env):**
```bash
# Port configuration
PORT=3000

# Database (use PostgreSQL in production)
DATABASE_TYPE=postgres
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=flowise
DATABASE_USER=flowise
DATABASE_PASSWORD=your_password

# JWT Authentication
JWT_AUTH_TOKEN_SECRET='your-secret-key'
JWT_REFRESH_TOKEN_SECRET='your-refresh-secret-key'

# Unblu Integration (if applicable)
UNBLU_AUTH_ENABLED=false
UNBLU_JWT_SECRET='your-unblu-secret'
UNBLU_JWT_ALGORITHM=HS256
UNBLU_JWT_MAX_AGE=1h

# Queue Mode (for distributed processing)
MODE=queue                    # 'queue' or 'api'
REDIS_HOST=localhost
REDIS_PORT=6379

# Security
FLOWISE_SECRETKEY_OVERWRITE='encryption-key-for-credentials'
TRUST_PROXY=true              # Enable if behind load balancer
```

**UI (packages/ui/.env):**
```bash
VITE_PORT=8080               # Dev server port
```

### Queue Mode vs API Mode

**API Mode (default):**
- All requests processed synchronously in the main process
- Suitable for single-server deployments

**Queue Mode:**
- Predictions offloaded to BullMQ workers
- Requires Redis for job queue
- Horizontal scaling: Run multiple worker processes
- Start workers with: `pnpm start-worker`

## Testing Philosophy

- Unit tests using Vitest
- Tests located alongside source files (`*.test.ts`)
- Components package has comprehensive test coverage for security features
- Run tests before committing changes

## Security Considerations

**Input Validation:**
- All user inputs sanitized via `sanitizeMiddleware` (XSS prevention)
- Zod schema validation for structured inputs (`secureZodParser.ts`)
- File upload restrictions (type, size limits)

**Credential Storage:**
- Credentials encrypted at rest using AES-256-GCM
- Encryption key stored in `SECRETKEY_PATH` or `FLOWISE_SECRETKEY_OVERWRITE`
- Never log decrypted credentials

**HTTP Security:**
- CORS configuration via `CORS_ORIGINS`
- CSP headers for iframe embedding (`IFRAME_ORIGINS`)
- Rate limiting per chatflow via `RateLimiterManager`
- Proxy trust configuration via `TRUST_PROXY`

## Common Workflows

### Adding a New API Endpoint

1. **Create Entity** (if needed): `packages/server/src/database/entities/YourEntity.ts`
2. **Generate Migration**: `pnpm typeorm:migration-generate -- src/database/migrations/AddYourEntity`
3. **Create Service**: `packages/server/src/services/your-entity/index.ts`
4. **Create Controller**: `packages/server/src/controllers/your-entity/index.ts`
5. **Add Route**: `packages/server/src/routes/your-entity/index.ts`
6. **Register in Router**: Import route in `packages/server/src/routes/index.ts`

### Debugging ChatFlow Execution

- Enable debug logging: `DEBUG=true` in server .env
- Check logs: `packages/server/logs/` (if `LOG_PATH` set)
- Use `/api/v1/chatflows/{id}/test` endpoint to test flows
- Inspect execution traces in BullMQ dashboard (if queue mode enabled)

### Working with TypeORM Entities

- All entities extend base columns (id, createdDate, updatedDate)
- Use `@Column({ type: 'timestamp' })` for timestamp columns (inherits from DataSource config)
- Workspace isolation: Add `workspaceId` column and filter in queries
- Organization isolation: Add `organizationId` for multi-tenant features

## Branch Strategy

- **main** - Production-ready code
- **feature/<name>** - New features
- **bugfix/<name>** - Bug fixes

## Code Style

- Prettier configuration in root `package.json` (4 spaces, single quotes, no semicolons)
- ESLint rules enforced via `pnpm lint`
- Pre-commit hooks via Husky run linting and formatting

## Performance Notes

- **Components build:** The largest package; use `--max-old-space-size=4096` if needed
- **Development mode:** Only UI and server hot-reload; rebuild components manually
- **Database migrations:** Run sequentially to avoid conflicts
- **Production builds:** Always run full `pnpm build` before deployment

## Useful File Locations

- **API Routes**: `packages/server/src/routes/index.ts` (central router)
- **Middleware Stack**: `packages/server/src/index.ts` (~line 200-400)
- **ChatFlow Execution**: `packages/components/src/handler.ts`
- **Node Definitions**: `packages/components/src/nodes/`
- **Entity Definitions**: `packages/server/src/database/entities/`
- **RBAC Permissions**: `packages/server/src/unblu/rbac/permissions.constants.ts`
- **Unblu Authentication**: `packages/server/src/middlewares/unbluAuth.ts`
