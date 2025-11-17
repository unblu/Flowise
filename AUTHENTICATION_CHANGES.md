# Authentication Changes - Whitelist Removal

## Summary
Removed most endpoints from the authentication whitelist to enforce JWT authentication on all API endpoints. Authentication is now handled at the infrastructure level with Unblu JWT tokens.

## Changes Made

### Modified File: `packages/server/src/utils/constants.ts`

**Before:** 45 endpoints were whitelisted (bypassing authentication)
**After:** Only 14 endpoints remain whitelisted

### Endpoints Still Whitelisted (No Authentication Required)

#### Health Check Endpoints (2)
- `/api/v1/ping` - Health check for load balancers/monitoring
- `/api/v1/version` - API version information

#### SSO Authentication Endpoints (12)
- Azure SSO: `/auth/azure/login`, `/auth/azure/logout`, `/auth/azure/callback`
- Google SSO: `/auth/google/login`, `/auth/google/logout`, `/auth/google/callback`
- Auth0 SSO: `/auth/auth0/login`, `/auth/auth0/logout`, `/auth/auth0/callback`
- GitHub SSO: `/auth/github/login`, `/auth/github/logout`, `/auth/github/callback`

### Endpoints Now Requiring Authentication (Previously Whitelisted)

All of the following endpoints now require either:
1. **Unblu JWT token** (Bearer token in Authorization header) - Primary method
2. **Enterprise JWT cookie** (for internal UI requests)
3. **API Key** (fallback for programmatic access)

#### API Key Verification
- `/api/v1/verify/apikey/`
- `/api/v1/chatflows/apikey/`

#### Public Content (Now Protected)
- `/api/v1/public-chatflows`
- `/api/v1/public-chatbotConfig`
- `/api/v1/public-executions`

#### Prediction & Execution
- `/api/v1/prediction/`
- `/api/v1/vector/upsert/`

#### Assets & Resources
- `/api/v1/node-icon/`
- `/api/v1/components-credentials-icon/`

#### Streaming & Uploads
- `/api/v1/chatflows-streaming`
- `/api/v1/chatflows-uploads`
- `/api/v1/get-upload-file`
- `/api/v1/attachments`

#### OpenAI Integration
- `/api/v1/openai-assistants-file/download`

#### User Interaction
- `/api/v1/feedback`
- `/api/v1/leads`

#### System Information
- `/api/v1/ip`
- `/api/v1/metrics`
- `/api/v1/settings`
- `/api/v1/pricing`

#### NVIDIA Integration
- `/api/v1/nvidia-nim`

#### Authentication Management (Now Protected)
- `/api/v1/auth/resolve`
- `/api/v1/auth/login`
- `/api/v1/auth/refreshToken`

#### Account Management
- `/api/v1/account/logout`
- `/api/v1/account/verify`
- `/api/v1/account/register`
- `/api/v1/account/resend-verification`
- `/api/v1/account/forgot-password`
- `/api/v1/account/reset-password`
- `/api/v1/account/basic-auth`
- `/api/v1/loginmethod`

#### OAuth2
- `/api/v1/oauth2-credential/callback`
- `/api/v1/oauth2-credential/refresh`

#### Text-to-Speech
- `/api/v1/text-to-speech/generate`
- `/api/v1/text-to-speech/abort`

#### Test Endpoints
- `/api/v1/user/test`

## Authentication Flow

### Request Authentication Order (in `packages/server/src/index.ts`)

For all non-whitelisted endpoints:

1. **Internal UI Requests** (with `x-request-from: internal` header)
   - Uses Enterprise JWT cookie authentication
   - Validates session token from `req.cookies.token`

2. **Unblu JWT Authentication** (if `UNBLU_AUTH_ENABLED=true`)
   - Extracts Bearer token from `Authorization` header
   - Validates JWT with `UNBLU_JWT_SECRET`
   - Extracts `userId` and `accountId` from token
   - Maps `accountId` to `workspaceId` and `organizationId`

3. **API Key Authentication** (fallback)
   - Extracts API key from `Authorization: Bearer <key>` header
   - Validates key against database
   - Associates request with workspace/organization

### Required Environment Variables

```bash
# Enable Unblu JWT authentication
UNBLU_AUTH_ENABLED=true

# JWT secret for validation (defaults to JWT_AUTH_TOKEN_SECRET if not set)
UNBLU_JWT_SECRET=your_secret_key

# JWT algorithm (HS256, HS384, or HS512)
UNBLU_JWT_ALGORITHM=HS256

# Maximum token age
UNBLU_JWT_MAX_AGE=1h
```

## Security Improvements

1. **Reduced Attack Surface**: 31 fewer endpoints bypass authentication
2. **Consistent Security**: All business logic endpoints now require authentication
3. **Infrastructure-Level Control**: JWT tokens generated and validated at infrastructure level
4. **Fallback Support**: API Keys still supported for programmatic access
5. **Health Monitoring**: Ping/version endpoints remain accessible for operational monitoring

## Testing

To verify the changes:

### Test Protected Endpoints (Should Return 401)
```bash
# Should fail without authentication
curl http://localhost:3000/api/v1/chatflows

# Should succeed with Unblu JWT
curl -H "Authorization: Bearer <unblu-jwt-token>" http://localhost:3000/api/v1/chatflows

# Should succeed with API Key
curl -H "Authorization: Bearer <api-key>" http://localhost:3000/api/v1/chatflows
```

### Test Whitelisted Endpoints (Should Succeed Without Auth)
```bash
# Should succeed without authentication
curl http://localhost:3000/api/v1/ping
curl http://localhost:3000/api/v1/version
```

## Backward Compatibility

- **API Key users**: No changes required, API Keys continue to work
- **Internal UI**: No changes required, cookie-based JWT continues to work
- **External integrations**: Must now provide Unblu JWT token or API Key

## Migration Notes

Any external systems or scripts that were relying on unauthenticated access to the removed endpoints must be updated to:

1. Obtain an Unblu JWT token from the infrastructure layer, OR
2. Use an API Key for authentication

No database migrations or configuration changes are required beyond ensuring `UNBLU_AUTH_ENABLED=true` in the environment.
