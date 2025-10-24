// Mock for SSOBase to prevent import errors in tests
import express from 'express'

abstract class SSOBase {
    protected app: express.Application
    protected ssoConfig: any

    constructor(app: express.Application, ssoConfig?: any) {
        this.app = app
        this.ssoConfig = ssoConfig
    }

    setSSOConfig(ssoConfig: any) {
        this.ssoConfig = ssoConfig
    }

    abstract getProviderName(): string
    abstract getAuthenticateOptions(): any
    abstract getAuthenticateCallback(): any
}

export default SSOBase
