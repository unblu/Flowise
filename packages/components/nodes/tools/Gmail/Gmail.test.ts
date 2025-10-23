import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getCredentialData: vi.fn().mockResolvedValue({ access_token: 'test-token' }),
    getCredentialParam: vi.fn((param) => param === 'access_token' ? 'test-token' : null),
    refreshOAuth2Token: vi.fn((id, data) => Promise.resolve(data)),
    convertMultiOptionsToStringArray: vi.fn((input) => {
        if (Array.isArray(input)) return input
        if (typeof input === 'string') return [input]
        return []
    })
}))

vi.mock('./core', () => ({
    createGmailTools: vi.fn((config) => [
        { name: 'gmail_tool_1', accessToken: config.accessToken },
        { name: 'gmail_tool_2', accessToken: config.accessToken }
    ])
}))

describe('Gmail', () => {
    let nodeClass: any
    let Gmail_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./Gmail')
        Gmail_Tools = module.nodeClass
        nodeClass = new Gmail_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Gmail')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('gmail')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('Gmail')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('gmail.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about Gmail operations', () => {
            expect(nodeClass.description).toContain('Gmail')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include Gmail in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('Gmail')
        })

        it('should include Tool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('Tool')
        })
    })

    describe('Credential Configuration', () => {
        it('should have credential configuration', () => {
            expect(nodeClass.credential).toBeDefined()
            expect(nodeClass.credential.name).toBe('credential')
        })

        it('should use gmailOAuth2 credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('gmailOAuth2')
        })

        it('should require credential', () => {
            expect(nodeClass.credential.optional).toBeUndefined()
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have gmailType input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'gmailType')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
        })

        it('should have 4 Gmail type options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'gmailType')
            expect(input.options).toHaveLength(4)
            expect(input.options.some((o: any) => o.name === 'drafts')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'messages')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'labels')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'threads')).toBe(true)
        })

        it('should have draftActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'draftActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have messageActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'messageActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have labelActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'labelActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have threadActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'threadActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have show condition for draftActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'draftActions')
            expect(input.show).toBeDefined()
            expect(input.show.gmailType).toContain('drafts')
        })

        it('should have show condition for messageActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'messageActions')
            expect(input.show).toBeDefined()
            expect(input.show.gmailType).toContain('messages')
        })

        it('should have draft action options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'draftActions')
            expect(input.options.length).toBeGreaterThan(0)
            expect(input.options.some((o: any) => o.name === 'listDrafts')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'createDraft')).toBe(true)
        })

        it('should have message action options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'messageActions')
            expect(input.options.length).toBeGreaterThan(0)
            expect(input.options.some((o: any) => o.name === 'listMessages')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'sendMessage')).toBe(true)
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with drafts type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['listDrafts']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBeGreaterThan(0)
        })

        it('should initialize with messages type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'messages',
                    messageActions: ['listMessages']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should initialize with labels type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'labels',
                    labelActions: ['listLabels']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should initialize with threads type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'threads',
                    threadActions: ['listThreads']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should throw error when no access token', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockReturnValueOnce(null)

            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['listDrafts']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No access token')
        })

        it('should refresh OAuth2 token', async () => {
            const { refreshOAuth2Token } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['listDrafts']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(refreshOAuth2Token).toHaveBeenCalled()
        })

        it('should pass accessToken to createGmailTools', async () => {
            const { createGmailTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['listDrafts']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGmailTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    accessToken: 'test-token'
                })
            )
        })

        it('should pass actions to createGmailTools', async () => {
            const { createGmailTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'messages',
                    messageActions: ['sendMessage', 'listMessages']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGmailTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    actions: expect.any(Array)
                })
            )
        })

        it('should transform draft parameters', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['createDraft'],
                    draftTo: 'test@example.com',
                    draftSubject: 'Test Subject',
                    draftBody: 'Test Body'
                },
                credential: 'cred-id'
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.draftTo).toBe('test@example.com')
            expect(params.draftSubject).toBe('Test Subject')
            expect(params.draftBody).toBe('Test Body')
        })

        it('should transform message parameters', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'messages',
                    messageActions: ['sendMessage'],
                    messageTo: 'recipient@example.com',
                    messageSubject: 'Message Subject',
                    messageBody: 'Message Body'
                },
                credential: 'cred-id'
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.messageTo).toBe('recipient@example.com')
            expect(params.messageSubject).toBe('Message Subject')
            expect(params.messageBody).toBe('Message Body')
        })

        it('should handle CC and BCC for drafts', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['createDraft'],
                    draftCc: 'cc@example.com',
                    draftBcc: 'bcc@example.com'
                },
                credential: 'cred-id'
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.draftCc).toBe('cc@example.com')
            expect(params.draftBcc).toBe('bcc@example.com')
        })

        it('should handle label parameters', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'labels',
                    labelActions: ['createLabel'],
                    labelName: 'My Label',
                    labelColor: '#ff0000'
                },
                credential: 'cred-id'
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.labelName).toBe('My Label')
            expect(params.labelColor).toBe('#ff0000')
        })

        it('should handle thread parameters', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'threads',
                    threadActions: ['listThreads'],
                    threadMaxResults: 50,
                    threadQuery: 'is:unread'
                },
                credential: 'cred-id'
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.threadMaxResults).toBe(50)
            expect(params.threadQuery).toBe('is:unread')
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
        it('should have unique input names', () => {
            const names = nodeClass.inputs.map((i: any) => i.name)
            const uniqueNames = new Set(names)
            expect(uniqueNames.size).toBe(names.length)
        })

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
                    gmailType: 'drafts',
                    draftActions: []
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle undefined parameters in transform', () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(typeof params).toBe('object')
            expect(Object.keys(params).length).toBe(0)
        })

        it('should have additionalParams flag on parameter inputs', () => {
            const paramInput = nodeClass.inputs.find((i: any) => i.name === 'draftMaxResults')
            expect(paramInput?.additionalParams).toBe(true)
        })

        it('should have optional flag on parameter inputs', () => {
            const paramInput = nodeClass.inputs.find((i: any) => i.name === 'draftTo')
            expect(paramInput?.optional).toBe(true)
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialData } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['listDrafts']
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tools with access token in each tool', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'messages',
                    messageActions: ['sendMessage']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            tools.forEach((tool: any) => {
                expect(tool.accessToken).toBe('test-token')
            })
        })

        it('should support multiple draft actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    gmailType: 'drafts',
                    draftActions: ['listDrafts', 'createDraft', 'deleteDraft']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle all Gmail types sequentially', async () => {
            const types = ['drafts', 'messages', 'labels', 'threads']

            for (const type of types) {
                const nodeData: INodeData = {
                    inputs: {
                        gmailType: type,
                        [`${type === 'messages' ? 'message' : type === 'labels' ? 'label' : type === 'threads' ? 'thread' : 'draft'}Actions`]:
                            ['list']
                    },
                    credential: 'cred-id'
                } as any

                const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

                expect(Array.isArray(tools)).toBe(true)
            }
        })
    })
})
