import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getCredentialData: vi.fn().mockResolvedValue({}),
    getCredentialParam: vi.fn().mockReturnValue(''),
    executeJavaScriptCode: vi.fn().mockResolvedValue('response text'),
    createCodeExecutionSandbox: vi.fn().mockReturnValue({})
}))

vi.mock('../../../src/validator', () => ({
    isValidUUID: vi.fn((id: string) => {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        return uuidRegex.test(id)
    }),
    isValidURL: vi.fn((url: string) => {
        try {
            new URL(url)
            return true
        } catch {
            return false
        }
    })
}))

describe('ChatflowTool', () => {
    let nodeClass: any
    let ChatflowTool_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./ChatflowTool')
        ChatflowTool_Tools = module.nodeClass
        nodeClass = new ChatflowTool_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Chatflow Tool')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('ChatflowTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(5.1)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('ChatflowTool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('chatflowTool.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about executing chatflow', () => {
            expect(nodeClass.description).toContain('chatflow')
            expect(nodeClass.description).toContain('execute')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include ChatflowTool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('ChatflowTool')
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

        it('should use chatflowApi credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('chatflowApi')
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

        it('should have selectedChatflow input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'selectedChatflow')
            expect(input).toBeDefined()
            expect(input.label).toBe('Select Chatflow')
            expect(input.type).toBe('asyncOptions')
        })

        it('should have name input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'name')
            expect(input).toBeDefined()
            expect(input.label).toBe('Tool Name')
            expect(input.type).toBe('string')
        })

        it('should have description input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'description')
            expect(input).toBeDefined()
            expect(input.label).toBe('Tool Description')
            expect(input.type).toBe('string')
        })

        it('should have returnDirect input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'returnDirect')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
            expect(input.optional).toBe(true)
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
            expect(input.default).toBe(false)
        })

        it('should have useQuestionFromChat input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'useQuestionFromChat')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
            expect(input.optional).toBe(true)
        })

        it('should have customInput input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'customInput')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
            expect(input.optional).toBe(true)
        })
    })

    describe('Load Methods', () => {
        it('should have listChatflows method', () => {
            expect(nodeClass.loadMethods).toBeDefined()
            expect(nodeClass.loadMethods.listChatflows).toBeDefined()
        })

        it('should return empty array when no appDataSource', async () => {
            const result = await nodeClass.loadMethods.listChatflows({} as any, {})
            expect(result).toEqual([])
        })

        it('should list chatflows from database', async () => {
            const mockChatflows = [
                { id: 'id1', name: 'Chatflow 1', type: 'CHATFLOW' },
                { id: 'id2', name: 'Chatflow 2', type: 'AGENTFLOW' }
            ]
            const mockRepo = {
                findBy: vi.fn().mockResolvedValue(mockChatflows)
            }
            const mockDataSource = {
                getRepository: vi.fn().mockReturnValue(mockRepo)
            }
            const options = {
                appDataSource: mockDataSource,
                databaseEntities: { ChatFlow: 'ChatFlow' }
            }

            const result = await nodeClass.loadMethods.listChatflows({} as any, options)

            expect(result).toHaveLength(2)
            expect(result[0].label).toBe('Chatflow 1')
            expect(result[0].name).toBe('id1')
        })

        it('should convert AGENTFLOW type to AgentflowV2', async () => {
            const mockChatflows = [{ id: 'id1', name: 'Agent', type: 'AGENTFLOW' }]
            const mockRepo = { findBy: vi.fn().mockResolvedValue(mockChatflows) }
            const mockDataSource = { getRepository: vi.fn().mockReturnValue(mockRepo) }
            const options = {
                appDataSource: mockDataSource,
                databaseEntities: { ChatFlow: 'ChatFlow' }
            }

            const result = await nodeClass.loadMethods.listChatflows({} as any, options)

            expect(result[0].description).toBe('AgentflowV2')
        })

        it('should convert MULTIAGENT type to AgentflowV1', async () => {
            const mockChatflows = [{ id: 'id1', name: 'Multi', type: 'MULTIAGENT' }]
            const mockRepo = { findBy: vi.fn().mockResolvedValue(mockChatflows) }
            const mockDataSource = { getRepository: vi.fn().mockReturnValue(mockRepo) }
            const options = {
                appDataSource: mockDataSource,
                databaseEntities: { ChatFlow: 'ChatFlow' }
            }

            const result = await nodeClass.loadMethods.listChatflows({} as any, options)

            expect(result[0].description).toBe('AgentflowV1')
        })

        it('should convert ASSISTANT type to Custom Assistant', async () => {
            const mockChatflows = [{ id: 'id1', name: 'Assistant', type: 'ASSISTANT' }]
            const mockRepo = { findBy: vi.fn().mockResolvedValue(mockChatflows) }
            const mockDataSource = { getRepository: vi.fn().mockReturnValue(mockRepo) }
            const options = {
                appDataSource: mockDataSource,
                databaseEntities: { ChatFlow: 'ChatFlow' }
            }

            const result = await nodeClass.loadMethods.listChatflows({} as any, options)

            expect(result[0].description).toBe('Custom Assistant')
        })
    })

    describe('Initialization', () => {
        const validUUID = '123e4567-e89b-12d3-a456-426614174000'
        const validBaseURL = 'http://localhost:3000'

        it('should initialize with valid inputs', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test-tool',
                    description: 'Test description'
                }
            } as any

            const options: ICommonObject = {
                baseURL: validBaseURL,
                chatflowid: 'different-uuid'
            }

            const tool = await nodeClass.init(nodeData, '', options)

            expect(tool).toBeDefined()
            expect(tool.name).toBe('test-tool')
        })

        it('should throw error for invalid chatflow UUID', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: 'invalid-uuid',
                    name: 'test',
                    description: 'Test'
                }
            } as any

            await expect(nodeClass.init(nodeData, '', { baseURL: validBaseURL })).rejects.toThrow('Invalid chatflow ID')
        })

        it('should throw error for missing chatflow UUID', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test'
                }
            } as any

            await expect(nodeClass.init(nodeData, '', { baseURL: validBaseURL })).rejects.toThrow('Invalid chatflow ID')
        })

        it('should throw error for invalid base URL', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test'
                }
            } as any

            await expect(nodeClass.init(nodeData, '', { baseURL: 'not-a-url' })).rejects.toThrow('Invalid base URL')
        })

        it('should throw error when calling same chatflow', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test'
                }
            } as any

            await expect(nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: validUUID })).rejects.toThrow(
                'Cannot call the same chatflow'
            )
        })

        it('should use default name when not provided', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    description: 'Test'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.name).toBe('chatflow_tool')
        })

        it('should use question from chat when enabled', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test',
                    useQuestionFromChat: true
                }
            } as any

            const tool = await nodeClass.init(nodeData, 'user question', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.input).toBe('user question')
        })

        it('should use custom input when provided', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test',
                    customInput: 'custom input text'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.input).toBe('custom input text')
        })

        it('should prefer input baseURL over options baseURL', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test',
                    baseURL: 'http://custom:4000'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.baseURL).toBe('http://custom:4000')
        })

        it('should parse JSON string overrideConfig', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test',
                    overrideConfig: '{"key": "value"}'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.overrideConfig).toEqual({ key: 'value' })
        })

        it('should handle object overrideConfig', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test',
                    overrideConfig: { key: 'value' }
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.overrideConfig).toEqual({ key: 'value' })
        })

        it('should set returnDirect when enabled', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test',
                    returnDirect: true
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.returnDirect).toBe(true)
        })

        it('should set startNewSession when enabled', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test',
                    startNewSession: true
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.startNewSession).toBe(true)
        })

        it('should include authorization header when API key provided', async () => {
            const { getCredentialData, getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialData as any).mockResolvedValue({ chatflowApiKey: 'test-key' })
            ;(getCredentialParam as any).mockReturnValue('test-key')

            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: validUUID,
                    name: 'test',
                    description: 'Test'
                },
                credential: 'cred-id'
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: validBaseURL, chatflowid: 'other' })

            expect(tool.headers).toEqual({ Authorization: 'Bearer test-key' })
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
            expect(nodeClass.name).toMatch(/^[A-Z][a-zA-Z0-9]*$/)
            expect(nodeClass.type).toMatch(/^[A-Z][a-zA-Z0-9]*$/)
        })

        it('should have proper input structure', () => {
            nodeClass.inputs.forEach((input: any) => {
                expect(input.label).toBeDefined()
                expect(input.name).toBeDefined()
                expect(input.type).toBeDefined()
            })
        })

        it('should have additionalParams for optional settings', () => {
            const additionalInputs = ['overrideConfig', 'baseURL', 'startNewSession', 'useQuestionFromChat', 'customInput']
            additionalInputs.forEach((inputName) => {
                const input = nodeClass.inputs.find((i: any) => i.name === inputName)
                expect(input?.additionalParams).toBe(true)
            })
        })

        it('should have show condition for customInput', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'customInput')
            expect(input?.show).toBeDefined()
            expect(input?.show.useQuestionFromChat).toBe(false)
        })

        it('should have placeholder for baseURL', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'baseURL')
            expect(input?.placeholder).toContain('localhost:3000')
        })

        it('should have rows for description', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'description')
            expect(input?.rows).toBe(3)
        })

        it('should validate UUID format strictly', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: '12345',
                    name: 'test',
                    description: 'Test'
                }
            } as any

            await expect(nodeClass.init(nodeData, '', { baseURL: 'http://localhost:3000' })).rejects.toThrow()
        })

        it('should validate URL format strictly', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: '123e4567-e89b-12d3-a456-426614174000',
                    name: 'test',
                    description: 'Test'
                }
            } as any

            await expect(nodeClass.init(nodeData, '', { baseURL: 'not a valid url' })).rejects.toThrow()
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialData } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: '123e4567-e89b-12d3-a456-426614174000',
                    name: 'test',
                    description: 'Test'
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { baseURL: 'http://localhost:3000', chatflowid: 'other' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tool with all properties', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: '123e4567-e89b-12d3-a456-426614174000',
                    name: 'complete-tool',
                    description: 'Complete test tool',
                    returnDirect: true,
                    startNewSession: true,
                    baseURL: 'http://test:5000',
                    overrideConfig: { key: 'val' }
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: 'http://localhost:3000', chatflowid: 'other' })

            expect(tool.name).toBe('complete-tool')
            expect(tool.description).toBe('Complete test tool')
            expect(tool.returnDirect).toBe(true)
            expect(tool.startNewSession).toBe(true)
            expect(tool.baseURL).toBe('http://test:5000')
            expect(tool.overrideConfig).toEqual({ key: 'val' })
        })

        it('should handle empty input gracefully', async () => {
            const nodeData: INodeData = {
                inputs: {
                    selectedChatflow: '123e4567-e89b-12d3-a456-426614174000',
                    name: 'test',
                    description: 'Test'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { baseURL: 'http://localhost:3000', chatflowid: 'other' })

            expect(tool.input).toBe('')
        })
    })
})
