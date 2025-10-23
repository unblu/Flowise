import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject, INodeOptionsValue } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getCredentialData: vi.fn().mockResolvedValue({ agentflowApiKey: 'test-api-key' }),
    getCredentialParam: vi.fn((param) => (param === 'agentflowApiKey' ? 'test-api-key' : null)),
    executeJavaScriptCode: vi.fn().mockResolvedValue('agentflow response'),
    createCodeExecutionSandbox: vi.fn((code, vars, config, additional) => ({
        code,
        vars,
        config,
        additional
    }))
}))

vi.mock('../../../src/validator', () => ({
    isValidUUID: vi.fn((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)),
    isValidURL: vi.fn((url) => {
        try {
            new URL(url)
            return true
        } catch {
            return false
        }
    })
}))

vi.mock('uuid', () => ({
    v4: vi.fn(() => 'mock-uuid-1234')
}))

describe('AgentAsTool', () => {
    let nodeClass: any
    let AgentAsTool_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./AgentAsTool')
        AgentAsTool_Tools = module.nodeClass
        nodeClass = new AgentAsTool_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Agent as Tool')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('agentAsTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('AgentAsTool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('agentastool.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about agent as tool', () => {
            expect(nodeClass.description).toContain('agentflow')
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

        it('should use agentflowApi credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('agentflowApi')
        })

        it('should have optional credential', () => {
            expect(nodeClass.credential.optional).toBe(true)
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have selectedAgentflow input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'selectedAgentflow')
            expect(input).toBeDefined()
            expect(input.type).toBe('asyncOptions')
            expect(input.loadMethod).toBe('listAgentflows')
        })

        it('should have name input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'name')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
            expect(input.label).toBe('Tool Name')
        })

        it('should have description input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'description')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
            expect(input.label).toBe('Tool Description')
        })

        it('should have returnDirect input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'returnDirect')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
        })

        it('should have overrideConfig input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'overrideConfig')
            expect(input).toBeDefined()
            expect(input.type).toBe('json')
            expect(input.optional).toBe(true)
        })

        it('should have baseURL input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'baseURL')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
            expect(input.optional).toBe(true)
        })

        it('should have startNewSession input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'startNewSession')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
        })

        it('should have useQuestionFromChat input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'useQuestionFromChat')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
        })

        it('should have customInput input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'customInput')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
            expect(input.optional).toBe(true)
        })

        it('should have show condition for customInput', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'customInput')
            expect(input.show).toBeDefined()
            expect(input.show.useQuestionFromChat).toBe(false)
        })
    })

    describe('Load Methods', () => {
        it('should have listAgentflows method', () => {
            expect(nodeClass.loadMethods).toBeDefined()
            expect(nodeClass.loadMethods.listAgentflows).toBeDefined()
        })

        it('should return empty array if no appDataSource', async () => {
            const nodeData: INodeData = { inputs: {} } as any
            const options: ICommonObject = {}

            const result = await nodeClass.loadMethods.listAgentflows(nodeData, options)

            expect(result).toEqual([])
        })

        it('should load agentflows from database', async () => {
            const mockAgentflows = [
                { id: 'agent-1', name: 'Test Agent 1', type: 'AGENTFLOW' },
                { id: 'agent-2', name: 'Test Agent 2', type: 'AGENTFLOW' }
            ]

            const mockRepository = {
                findBy: vi.fn().mockResolvedValue(mockAgentflows)
            }

            const mockDataSource = {
                getRepository: vi.fn().mockReturnValue(mockRepository)
            }

            const nodeData: INodeData = { inputs: {} } as any
            const options: ICommonObject = {
                appDataSource: mockDataSource,
                databaseEntities: { ChatFlow: 'ChatFlow' }
            }

            const result = await nodeClass.loadMethods.listAgentflows(nodeData, options)

            expect(result).toHaveLength(2)
            expect(result[0]).toEqual({ label: 'Test Agent 1', name: 'agent-1' })
            expect(result[1]).toEqual({ label: 'Test Agent 2', name: 'agent-2' })
        })

        it('should filter agentflows by type', async () => {
            const mockRepository = {
                findBy: vi.fn().mockResolvedValue([])
            }

            const mockDataSource = {
                getRepository: vi.fn().mockReturnValue(mockRepository)
            }

            const nodeData: INodeData = { inputs: {} } as any
            const options: ICommonObject = {
                appDataSource: mockDataSource,
                databaseEntities: { ChatFlow: 'ChatFlow' }
            }

            await nodeClass.loadMethods.listAgentflows(nodeData, options)

            expect(mockRepository.findBy).toHaveBeenCalledWith(
                expect.objectContaining({ type: 'AGENTFLOW' })
            )
        })
    })

    describe('Initialization', () => {
        const validUUID = '123e4567-e89b-12d3-a456-426614174000'
        const mockOptions: ICommonObject = {
            chatflowid: 'different-uuid',
            baseURL: 'http://localhost:3000'
        }

        it('should initialize with basic config', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test tool description'
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool).toBeDefined()
            expect(tool.name).toBe('test_tool')
            expect(tool.description).toBe('Test tool description')
        })

        it('should throw error for invalid agentflow UUID', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: 'invalid-uuid',
                    name: 'test_tool',
                    description: 'Test'
                },
                credential: ''
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow(
                'Invalid agentflow ID'
            )
        })

        it('should throw error for missing agentflow', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test_tool',
                    description: 'Test'
                },
                credential: ''
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow(
                'Invalid agentflow ID'
            )
        })

        it('should throw error for invalid baseURL', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    baseURL: 'not a valid url'
                },
                credential: ''
            } as any

            await expect(nodeClass.init(nodeData, '', { chatflowid: 'test' })).rejects.toThrow(
                'Invalid base URL'
            )
        })

        it('should throw error when calling same agentflow', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test'
                },
                credential: ''
            } as any

            await expect(
                nodeClass.init(nodeData, '', {
                    chatflowid: validUUID,
                    baseURL: 'http://localhost:3000'
                })
            ).rejects.toThrow('Cannot call the same agentflow')
        })

        it('should use default tool name if not provided', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    description: 'Test'
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.name).toBe('agentflow_tool')
        })

        it('should handle returnDirect option', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    returnDirect: true
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.returnDirect).toBe(true)
        })

        it('should handle useQuestionFromChat', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    useQuestionFromChat: true
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, 'user input question', mockOptions)

            expect(tool.input).toBe('user input question')
        })

        it('should handle customInput', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    useQuestionFromChat: false,
                    customInput: 'custom input text'
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.input).toBe('custom input text')
        })

        it('should handle startNewSession', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    startNewSession: true
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.startNewSession).toBe(true)
        })

        it('should parse JSON overrideConfig', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    overrideConfig: '{"key": "value"}'
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.overrideConfig).toEqual({ key: 'value' })
        })

        it('should use object overrideConfig directly', async () => {
            const config = { key: 'value' }
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    overrideConfig: config
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.overrideConfig).toEqual(config)
        })

        it('should use custom baseURL if provided', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test',
                    baseURL: 'http://custom-host:5000'
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.baseURL).toBe('http://custom-host:5000')
        })

        it('should add authorization header if API key provided', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test'
                },
                credential: 'cred-id'
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.headers).toEqual({ Authorization: 'Bearer test-api-key' })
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

        it('should handle empty string inputs', async () => {
            const validUUID = '123e4567-e89b-12d3-a456-426614174000'
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: '',
                    description: '',
                    customInput: ''
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', {
                chatflowid: 'test',
                baseURL: 'http://localhost:3000'
            })

            expect(tool.name).toBe('agentflow_tool')
            expect(tool.description).toBe('')
        })

        it('should validate UUID format strictly', async () => {
            const invalidUUIDs = ['123', 'abc-def', '123e4567-e89b-12d3', 'not-a-uuid']

            for (const uuid of invalidUUIDs) {
                const nodeData: INodeData = {
                    inputs: {
                        selectedAgentflow: uuid,
                        name: 'test',
                        description: 'test'
                    },
                    credential: ''
                } as any

                await expect(
                    nodeClass.init(nodeData, '', {
                        chatflowid: 'test',
                        baseURL: 'http://localhost:3000'
                    })
                ).rejects.toThrow('Invalid agentflow ID')
            }
        })

        it('should validate URL format strictly', async () => {
            const validUUID = '123e4567-e89b-12d3-a456-426614174000'
            const invalidURLs = ['not a url', 'just text', ':::invalid']

            for (const url of invalidURLs) {
                const nodeData: INodeData = {
                    inputs: {
                        selectedAgentflow: validUUID,
                        name: 'test',
                        description: 'test',
                        baseURL: url
                    },
                    credential: ''
                } as any

                await expect(
                    nodeClass.init(nodeData, '', { chatflowid: 'test' })
                ).rejects.toThrow('Invalid base URL')
            }
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialData } = await import('../../../src/utils')

            const validUUID = '123e4567-e89b-12d3-a456-426614174000'
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test',
                    description: 'test'
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', {
                chatflowid: 'test',
                baseURL: 'http://localhost:3000'
            })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should handle no credential provided', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockReturnValue(null)

            const validUUID = '123e4567-e89b-12d3-a456-426614174000'
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test',
                    description: 'test'
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', {
                chatflowid: 'test',
                baseURL: 'http://localhost:3000'
            })

            expect(tool.headers).toEqual({})
        })

        it('should create AgentflowTool instance', async () => {
            const validUUID = '123e4567-e89b-12d3-a456-426614174000'
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test_tool',
                    description: 'Test description',
                    returnDirect: false
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, '', {
                chatflowid: 'test',
                baseURL: 'http://localhost:3000'
            })

            expect(tool.name).toBe('test_tool')
            expect(tool.description).toBe('Test description')
            expect(tool.agentflowid).toBe(validUUID)
            expect(tool.baseURL).toBe('http://localhost:3000')
        })

        it('should prioritize useQuestionFromChat over customInput', async () => {
            const validUUID = '123e4567-e89b-12d3-a456-426614174000'
            const nodeData: INodeData = {
                inputs: {
                    selectedAgentflow: validUUID,
                    name: 'test',
                    description: 'test',
                    useQuestionFromChat: true,
                    customInput: 'custom input'
                },
                credential: ''
            } as any

            const tool = await nodeClass.init(nodeData, 'user question', {
                chatflowid: 'test',
                baseURL: 'http://localhost:3000'
            })

            expect(tool.input).toBe('user question')
        })
    })
})
