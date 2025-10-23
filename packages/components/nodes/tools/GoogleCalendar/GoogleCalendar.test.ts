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
    createGoogleCalendarTools: vi.fn((config) => [
        { name: 'calendar_tool_1', accessToken: config.accessToken },
        { name: 'calendar_tool_2', accessToken: config.accessToken }
    ])
}))

describe('GoogleCalendar', () => {
    let nodeClass: any
    let GoogleCalendar_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./GoogleCalendar')
        GoogleCalendar_Tools = module.nodeClass
        nodeClass = new GoogleCalendar_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Google Calendar')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('googleCalendarTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('GoogleCalendar')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('google-calendar.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about Google Calendar', () => {
            expect(nodeClass.description).toContain('Google Calendar')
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

        it('should use googleCalendarOAuth2 credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('googleCalendarOAuth2')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have calendarType input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'calendarType')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
        })

        it('should have 3 calendar type options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'calendarType')
            expect(input.options).toHaveLength(3)
            expect(input.options.some((o: any) => o.name === 'event')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'calendar')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'freebusy')).toBe(true)
        })

        it('should have eventActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'eventActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have calendarActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'calendarActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have show condition for eventActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'eventActions')
            expect(input.show).toBeDefined()
            expect(input.show.calendarType).toContain('event')
        })

        it('should have event action options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'eventActions')
            expect(input.options.length).toBeGreaterThan(0)
            expect(input.options.some((o: any) => o.name === 'listEvents')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'createEvent')).toBe(true)
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with event type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    calendarType: 'event',
                    eventActions: ['listEvents']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBeGreaterThan(0)
        })

        it('should initialize with calendar type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    calendarType: 'calendar',
                    calendarActions: ['listCalendars']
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
                    calendarType: 'event',
                    eventActions: ['listEvents']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No access token')
        })

        it('should refresh OAuth2 token', async () => {
            const { refreshOAuth2Token } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    calendarType: 'event',
                    eventActions: ['listEvents']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(refreshOAuth2Token).toHaveBeenCalled()
        })

        it('should pass accessToken to createGoogleCalendarTools', async () => {
            const { createGoogleCalendarTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    calendarType: 'event',
                    eventActions: ['listEvents']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleCalendarTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    accessToken: 'test-token'
                })
            )
        })

        it('should pass actions to createGoogleCalendarTools', async () => {
            const { createGoogleCalendarTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    calendarType: 'event',
                    eventActions: ['createEvent', 'listEvents']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleCalendarTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    actions: expect.any(Array)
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
                    calendarType: 'event',
                    eventActions: []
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
                    calendarType: 'event',
                    eventActions: ['listEvents']
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tools with access token', async () => {
            const nodeData: INodeData = {
                inputs: {
                    calendarType: 'event',
                    eventActions: ['createEvent']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            tools.forEach((tool: any) => {
                expect(tool.accessToken).toBe('test-token')
            })
        })

        it('should support multiple event actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    calendarType: 'event',
                    eventActions: ['listEvents', 'createEvent', 'deleteEvent']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle all calendar types', async () => {
            const types = ['event', 'calendar', 'freebusy']

            for (const type of types) {
                const nodeData: INodeData = {
                    inputs: {
                        calendarType: type,
                        [`${type}Actions`]: ['list']
                    },
                    credential: 'cred-id'
                } as any

                const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

                expect(Array.isArray(tools)).toBe(true)
            }
        })
    })
})
