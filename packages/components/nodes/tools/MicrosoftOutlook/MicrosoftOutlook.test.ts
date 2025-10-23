import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getCredentialData: vi.fn().mockResolvedValue({ access_token: 'test-token' }),
    getCredentialParam: vi.fn((param) => (param === 'access_token' ? 'test-token' : null)),
    refreshOAuth2Token: vi.fn((id, data) => Promise.resolve(data)),
    convertMultiOptionsToStringArray: vi.fn((input) => {
        if (Array.isArray(input)) return input
        if (typeof input === 'string') return [input]
        return []
    })
}))

vi.mock('./core', () => ({
    createOutlookTools: vi.fn((config) => [
        { name: 'outlook_tool_1', accessToken: config.accessToken },
        { name: 'outlook_tool_2', accessToken: config.accessToken }
    ])
}))

describe('MicrosoftOutlook', () => {
    let nodeClass: any
    let MicrosoftOutlook_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./MicrosoftOutlook')
        MicrosoftOutlook_Tools = module.nodeClass
        nodeClass = new MicrosoftOutlook_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Microsoft Outlook')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('microsoftOutlook')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('MicrosoftOutlook')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('outlook.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about Microsoft Outlook', () => {
            expect(nodeClass.description).toContain('Microsoft Outlook')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses).toContain('Tool')
        })
    })

    describe('Credential Configuration', () => {
        it('should have credential configuration', () => {
            expect(nodeClass.credential).toBeDefined()
            expect(nodeClass.credential.name).toBe('credential')
        })

        it('should use microsoftOutlookOAuth2 credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('microsoftOutlookOAuth2')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have outlookType input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'outlookType')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
        })

        it('should have messageActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'messageActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with message type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    outlookType: 'message',
                    messageActions: ['listMessages']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBeGreaterThan(0)
        })

        it('should throw error when no access token', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockReturnValueOnce(null)

            const nodeData: INodeData = {
                inputs: {
                    outlookType: 'message',
                    messageActions: ['listMessages']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No access token')
        })

        it('should refresh OAuth2 token', async () => {
            const { refreshOAuth2Token } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    outlookType: 'message',
                    messageActions: ['listMessages']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(refreshOAuth2Token).toHaveBeenCalled()
        })

        it('should pass accessToken to createOutlookTools', async () => {
            const { createOutlookTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    outlookType: 'message',
                    messageActions: ['listMessages']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createOutlookTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    accessToken: 'test-token'
                })
            )
        })
    })

    describe('Node Metadata', () => {
        it('should have all required metadata fields', () => {
            expect(nodeClass.label).toBeDefined()
            expect(nodeClass.name).toBeDefined()
            expect(nodeClass.version).toBeDefined()
            expect(nodeClass.type).toBeDefined()
            expect(nodeClass.icon).toBeDefined()
            expect(nodeClass.category).toBeDefined()
            expect(nodeClass.description).toBeDefined()
            expect(nodeClass.baseClasses).toBeDefined()
            expect(nodeClass.inputs).toBeDefined()
        })

        it('should have version as number', () => {
            expect(typeof nodeClass.version).toBe('number')
            expect(nodeClass.version).toBeGreaterThan(0)
        })

        it('should have non-empty description', () => {
            expect(nodeClass.description.length).toBeGreaterThan(0)
        })
    })

    describe('Edge Cases', () => {
        it('should have consistent naming convention', () => {
            expect(nodeClass.name).toMatch(/^[a-z][a-zA-Z0-9]*$/)
            expect(nodeClass.type).toMatch(/^[A-Z][a-zA-Z0-9]*$/)
        })

        it('should have proper input structure', () => {
            nodeClass.inputs.forEach((input: any) => {
                expect(input.label).toBeDefined()
                expect(input.name).toBeDefined()
                expect(input.type).toBeDefined()
            })
        })

        it('should handle empty actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    outlookType: 'message',
                    messageActions: []
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialData } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    outlookType: 'message',
                    messageActions: ['listMessages']
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tools with access token', async () => {
            const nodeData: INodeData = {
                inputs: {
                    outlookType: 'message',
                    messageActions: ['sendMessage']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            tools.forEach((tool: any) => {
                expect(tool.accessToken).toBe('test-token')
            })
        })
    })
})
