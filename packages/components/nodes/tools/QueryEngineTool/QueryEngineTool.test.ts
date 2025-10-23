import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('llamaindex', () => ({
    QueryEngineTool: vi.fn().mockImplementation((config) => ({
        queryEngine: config.queryEngine,
        metadata: config.metadata
    }))
}))

describe('QueryEngineTool', () => {
    let nodeClass: any
    let QueryEngine_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./QueryEngineTool')
        QueryEngine_Tools = module.nodeClass
        nodeClass = new QueryEngine_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('QueryEngine Tool')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('queryEngineToolLlamaIndex')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(2.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('QueryEngineTool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('queryEngineTool.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about query engine', () => {
            expect(nodeClass.description).toContain('query engine')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include QueryEngineTool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('QueryEngineTool')
        })

        it('should include Tool_LlamaIndex in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('Tool_LlamaIndex')
        })

        it('should have LlamaIndex tag', () => {
            expect(Array.isArray(nodeClass.tags)).toBe(true)
            expect(nodeClass.tags).toContain('LlamaIndex')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have baseQueryEngine input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'baseQueryEngine')
            expect(input).toBeDefined()
            expect(input.label).toBe('Base QueryEngine')
            expect(input.type).toBe('BaseQueryEngine')
        })

        it('should have toolName input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'toolName')
            expect(input).toBeDefined()
            expect(input.label).toBe('Tool Name')
            expect(input.type).toBe('string')
        })

        it('should have toolDesc input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'toolDesc')
            expect(input).toBeDefined()
            expect(input.label).toBe('Tool Description')
            expect(input.type).toBe('string')
        })

        it('should have exactly 3 inputs', () => {
            expect(nodeClass.inputs.length).toBe(3)
        })

        it('should have baseQueryEngine as required input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'baseQueryEngine')
            expect(input.optional).toBeUndefined()
        })

        it('should have toolName as required input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'toolName')
            expect(input.optional).toBeUndefined()
        })

        it('should have toolDesc as required input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'toolDesc')
            expect(input.optional).toBeUndefined()
        })

        it('should have description for toolName input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'toolName')
            expect(input.description).toBeDefined()
            expect(input.description).toContain('underscore')
        })

        it('should have rows attribute for toolDesc', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'toolDesc')
            expect(input.rows).toBe(4)
        })

        it('should specify naming convention in toolName description', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'toolName')
            expect(input.description).toContain('small capital letter')
            expect(input.description).toContain('my_tool')
        })
    })

    describe('Initialization', () => {
        const mockQueryEngine = {
            query: vi.fn().mockResolvedValue({ response: 'test response' })
        }

        it('should initialize with query engine, name and description', async () => {
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'test_tool',
                    toolDesc: 'Test tool description'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.queryEngine).toBe(mockQueryEngine)
            expect(tool.metadata.name).toBe('test_tool')
            expect(tool.metadata.description).toBe('Test tool description')
        })

        it('should pass queryEngine to QueryEngineTool', async () => {
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'my_tool',
                    toolDesc: 'Description'
                }
            } as any

            await nodeClass.init(nodeData)

            const { QueryEngineTool } = await import('llamaindex')
            expect(QueryEngineTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    queryEngine: mockQueryEngine
                })
            )
        })

        it('should pass metadata with name to QueryEngineTool', async () => {
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'custom_name',
                    toolDesc: 'Description'
                }
            } as any

            await nodeClass.init(nodeData)

            const { QueryEngineTool } = await import('llamaindex')
            expect(QueryEngineTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    metadata: expect.objectContaining({
                        name: 'custom_name'
                    })
                })
            )
        })

        it('should pass metadata with description to QueryEngineTool', async () => {
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'tool',
                    toolDesc: 'Custom description text'
                }
            } as any

            await nodeClass.init(nodeData)

            const { QueryEngineTool } = await import('llamaindex')
            expect(QueryEngineTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    metadata: expect.objectContaining({
                        description: 'Custom description text'
                    })
                })
            )
        })

        it('should handle different query engine types', async () => {
            const customQueryEngine = {
                query: vi.fn(),
                retrieve: vi.fn(),
                synthesize: vi.fn()
            }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: customQueryEngine,
                    toolName: 'custom_engine',
                    toolDesc: 'Custom engine description'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.queryEngine).toBe(customQueryEngine)
        })

        it('should handle snake_case tool names', async () => {
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'my_custom_tool_name',
                    toolDesc: 'Description'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.metadata.name).toBe('my_custom_tool_name')
        })

        it('should handle multi-line descriptions', async () => {
            const multiLineDesc = 'Line 1\nLine 2\nLine 3'
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'tool',
                    toolDesc: multiLineDesc
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.metadata.description).toBe(multiLineDesc)
        })

        it('should handle empty tool name', async () => {
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: '',
                    toolDesc: 'Description'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.metadata.name).toBe('')
        })

        it('should handle empty description', async () => {
            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'tool',
                    toolDesc: ''
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.metadata.description).toBe('')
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

        it('should have tags array', () => {
            expect(Array.isArray(nodeClass.tags)).toBe(true)
            expect(nodeClass.tags.length).toBeGreaterThan(0)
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

        it('should use QueryEngineTool from llamaindex', async () => {
            const { QueryEngineTool } = await import('llamaindex')
            const mockQueryEngine = { query: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'test',
                    toolDesc: 'Test'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(QueryEngineTool).toHaveBeenCalled()
        })

        it('should handle special characters in description', async () => {
            const specialDesc = 'Description with @#$% special & characters'
            const mockQueryEngine = { query: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'tool',
                    toolDesc: specialDesc
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.metadata.description).toBe(specialDesc)
        })

        it('should handle long descriptions', async () => {
            const longDesc = 'A'.repeat(1000)
            const mockQueryEngine = { query: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'tool',
                    toolDesc: longDesc
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.metadata.description).toBe(longDesc)
        })
    })

    describe('Integration', () => {
        it('should work with BaseQueryEngine interface', async () => {
            const mockQueryEngine = {
                query: vi.fn().mockResolvedValue({ response: 'answer' }),
                synthesize: vi.fn()
            }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'integration_tool',
                    toolDesc: 'Integration test tool'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.queryEngine).toHaveProperty('query')
        })

        it('should create tool with proper metadata structure', async () => {
            const mockQueryEngine = { query: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'metadata_tool',
                    toolDesc: 'Metadata test'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.metadata).toBeDefined()
            expect(tool.metadata.name).toBeDefined()
            expect(tool.metadata.description).toBeDefined()
        })

        it('should pass all configuration to QueryEngineTool', async () => {
            const { QueryEngineTool } = await import('llamaindex')
            const mockQueryEngine = { query: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'complete_tool',
                    toolDesc: 'Complete configuration'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(QueryEngineTool).toHaveBeenCalledWith({
                queryEngine: mockQueryEngine,
                metadata: {
                    name: 'complete_tool',
                    description: 'Complete configuration'
                }
            })
        })

        it('should initialize successfully multiple times', async () => {
            const mockQueryEngine = { query: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    baseQueryEngine: mockQueryEngine,
                    toolName: 'tool',
                    toolDesc: 'Description'
                }
            } as any

            const tool1 = await nodeClass.init(nodeData)
            const tool2 = await nodeClass.init(nodeData)

            expect(tool1).toBeDefined()
            expect(tool2).toBeDefined()
        })
    })
})
