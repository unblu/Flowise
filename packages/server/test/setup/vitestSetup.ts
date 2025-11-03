import { vi } from 'vitest'

// Base SSO Mock class that all SSO providers extend
class MockSSOBase {
    protected app: any
    protected ssoConfig: any

    constructor(app: any, ssoConfig?: any) {
        this.app = app
        this.ssoConfig = ssoConfig
    }

    setSSOConfig(ssoConfig: any) {
        this.ssoConfig = ssoConfig
    }

    initialize() {
        // Mock implementation - do nothing
    }

    getProviderName(): string {
        return 'MockSSO'
    }

    getAuthenticateOptions(): any {
        return {}
    }

    getAuthenticateCallback(): any {
        return () => {}
    }

    getRouter(): any {
        return {
            get: vi.fn(),
            post: vi.fn()
        }
    }
}

// Mock SSO classes to prevent import errors
vi.mock('../../src/enterprise/sso/SSOBase', () => {
    return { default: MockSSOBase }
})

// Mock Azure SSO
vi.mock('../../src/enterprise/sso/AzureSSO', () => {
    class AzureSSO extends MockSSOBase {
        static LOGIN_URI = '/api/v1/azure/login'
        static CALLBACK_URI = '/api/v1/azure/callback'
        static LOGOUT_URI = '/api/v1/azure/logout'

        getProviderName(): string {
            return 'Azure SSO (Mock)'
        }
    }
    return { default: AzureSSO }
})

// Mock other SSO providers
vi.mock('../../src/enterprise/sso/GoogleSSO', () => {
    class GoogleSSO extends MockSSOBase {
        getProviderName(): string {
            return 'Google SSO (Mock)'
        }
    }
    return { default: GoogleSSO }
})

vi.mock('../../src/enterprise/sso/GithubSSO', () => {
    class GithubSSO extends MockSSOBase {
        getProviderName(): string {
            return 'Github SSO (Mock)'
        }
    }
    return { default: GithubSSO }
})

vi.mock('../../src/enterprise/sso/Auth0SSO', () => {
    class Auth0SSO extends MockSSOBase {
        getProviderName(): string {
            return 'Auth0 SSO (Mock)'
        }
    }
    return { default: Auth0SSO }
})
