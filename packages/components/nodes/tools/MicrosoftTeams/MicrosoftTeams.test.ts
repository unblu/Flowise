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
    createTeamsTools: vi.fn((config) => [
        { name: 'teams_tool_1', accessToken: config.accessToken, type: config.type },
        { name: 'teams_tool_2', accessToken: config.accessToken, type: config.type }
    ])
}))

describe('MicrosoftTeams', () => {
    let nodeClass: any
    let MicrosoftTeams_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./MicrosoftTeams')
        MicrosoftTeams_Tools = module.nodeClass
        nodeClass = new MicrosoftTeams_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Microsoft Teams')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('microsoftTeams')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('MicrosoftTeams')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('teams.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about Microsoft Teams', () => {
            expect(nodeClass.description).toContain('Microsoft Teams')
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

        it('should use microsoftTeamsOAuth2 credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('microsoftTeamsOAuth2')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have teamsType input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'teamsType')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
        })

        it('should have 3 teams type options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'teamsType')
            expect(input.options).toHaveLength(3)
            expect(input.options.some((o: any) => o.name === 'channel')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'chat')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'chatMessage')).toBe(true)
        })

        it('should have channelActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'channelActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have chatActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'chatActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have chatMessageActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'chatMessageActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have show condition for channelActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'channelActions')
            expect(input.show).toBeDefined()
            expect(input.show.teamsType).toContain('channel')
        })

        it('should have show condition for chatActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'chatActions')
            expect(input.show).toBeDefined()
            expect(input.show.teamsType).toContain('chat')
        })

        it('should have show condition for chatMessageActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'chatMessageActions')
            expect(input.show).toBeDefined()
            expect(input.show.teamsType).toContain('chatMessage')
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with channel type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['listChannels']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBeGreaterThan(0)
        })

        it('should initialize with chat type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'chat',
                    chatActions: ['listChats']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should initialize with chatMessage type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'chatMessage',
                    chatMessageActions: ['listMessages']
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
                    teamsType: 'channel',
                    channelActions: ['listChannels']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No access token')
        })

        it('should refresh OAuth2 token', async () => {
            const { refreshOAuth2Token } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['listChannels']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(refreshOAuth2Token).toHaveBeenCalled()
        })

        it('should pass accessToken to createTeamsTools', async () => {
            const { createTeamsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['listChannels']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createTeamsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    accessToken: 'test-token'
                })
            )
        })

        it('should pass type to createTeamsTools', async () => {
            const { createTeamsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'chat',
                    chatActions: ['listChats']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createTeamsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'chat'
                })
            )
        })

        it('should pass actions to createTeamsTools', async () => {
            const { createTeamsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['listChannels', 'createChannel']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createTeamsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    actions: expect.any(Array)
                })
            )
        })

        it('should pass default parameters to createTeamsTools', async () => {
            const { createTeamsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['listChannels'],
                    teamIdListChannels: 'team-123',
                    maxResultsListChannels: 100
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createTeamsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    defaultParams: expect.objectContaining({
                        teamIdListChannels: 'team-123',
                        maxResultsListChannels: 100
                    })
                })
            )
        })
    })

    describe('Transform Node Inputs', () => {
        it('should transform channel parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    teamIdListChannels: 'team-123',
                    maxResultsListChannels: 50,
                    teamIdGetChannel: 'team-456',
                    channelIdGetChannel: 'channel-789'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.teamIdListChannels).toBe('team-123')
            expect(params.maxResultsListChannels).toBe(50)
            expect(params.teamIdGetChannel).toBe('team-456')
            expect(params.channelIdGetChannel).toBe('channel-789')
        })

        it('should transform chat parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    maxResultsListChats: 25,
                    chatIdGetChat: 'chat-123',
                    chatTypeCreateChat: 'group',
                    topicCreateChat: 'Project Discussion'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.maxResultsListChats).toBe(25)
            expect(params.chatIdGetChat).toBe('chat-123')
            expect(params.chatTypeCreateChat).toBe('group')
            expect(params.topicCreateChat).toBe('Project Discussion')
        })

        it('should transform chat message parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    chatChannelIdListMessages: 'chat-123',
                    teamIdListMessages: 'team-456',
                    messageBodySendMessage: 'Hello team!',
                    contentTypeSendMessage: 'text'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.chatChannelIdListMessages).toBe('chat-123')
            expect(params.teamIdListMessages).toBe('team-456')
            expect(params.messageBodySendMessage).toBe('Hello team!')
            expect(params.contentTypeSendMessage).toBe('text')
        })

        it('should handle missing parameters', () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(Object.keys(params).length).toBe(0)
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
                    teamsType: 'channel',
                    channelActions: []
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should have all channel action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'channelActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('listChannels')
            expect(actionNames).toContain('getChannel')
            expect(actionNames).toContain('createChannel')
            expect(actionNames).toContain('updateChannel')
            expect(actionNames).toContain('deleteChannel')
        })

        it('should have all chat action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'chatActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('listChats')
            expect(actionNames).toContain('getChat')
            expect(actionNames).toContain('createChat')
            expect(actionNames).toContain('updateChat')
            expect(actionNames).toContain('deleteChat')
        })

        it('should have all chat message action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'chatMessageActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('listMessages')
            expect(actionNames).toContain('getMessage')
            expect(actionNames).toContain('sendMessage')
            expect(actionNames).toContain('updateMessage')
            expect(actionNames).toContain('deleteMessage')
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialData } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['listChannels']
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tools with access token', async () => {
            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['createChannel']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            tools.forEach((tool: any) => {
                expect(tool.accessToken).toBe('test-token')
            })
        })

        it('should support multiple channel actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    teamsType: 'channel',
                    channelActions: ['listChannels', 'createChannel', 'updateChannel']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle all teams types', async () => {
            const types = ['channel', 'chat', 'chatMessage']

            for (const type of types) {
                let actions: string[] = []
                let actionsField = ''

                if (type === 'channel') {
                    actions = ['listChannels']
                    actionsField = 'channelActions'
                } else if (type === 'chat') {
                    actions = ['listChats']
                    actionsField = 'chatActions'
                } else if (type === 'chatMessage') {
                    actions = ['listMessages']
                    actionsField = 'chatMessageActions'
                }

                const nodeData: INodeData = {
                    inputs: {
                        teamsType: type,
                        [actionsField]: actions
                    },
                    credential: 'cred-id'
                } as any

                const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

                expect(Array.isArray(tools)).toBe(true)
                tools.forEach((tool: any) => {
                    expect(tool.type).toBe(type)
                })
            }
        })
    })
})
