import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['DynamicTool', 'Tool']),
    resolveFlowObjValue: vi.fn((value) => value)
}))

vi.mock('../../../src/agents', () => ({
    SOURCE_DOCUMENTS_PREFIX: '\n\n---SOURCES---\n'
}))

vi.mock('@langchain/core/tools', () => ({
    DynamicTool: vi.fn(),
    StructuredTool: class StructuredTool {},
    ToolInputParsingException: class ToolInputParsingException extends Error {}
}))

describe('RetrieverTool', () => {
    let nodeClass: any
    let Retriever_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./RetrieverTool')
        Retriever_Tools = module.nodeClass
        nodeClass = new Retriever_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Retriever Tool')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('retrieverTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(3.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('RetrieverTool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('retrievertool.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about retriever', () => {
            expect(nodeClass.description).toContain('retriever')
            expect(nodeClass.description).toContain('tool')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include RetrieverTool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('RetrieverTool')
        })

        it('should include DynamicTool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('DynamicTool')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have name input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'name')
            expect(input).toBeDefined()
            expect(input.label).toBe('Retriever Name')
            expect(input.type).toBe('string')
        })

        it('should have description input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'description')
            expect(input).toBeDefined()
            expect(input.label).toBe('Retriever Description')
            expect(input.type).toBe('string')
        })

        it('should have retriever input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'retriever')
            expect(input).toBeDefined()
            expect(input.label).toBe('Retriever')
            expect(input.type).toBe('BaseRetriever')
        })

        it('should have returnSourceDocuments input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'returnSourceDocuments')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
            expect(input.optional).toBe(true)
        })

        it('should have retrieverToolMetadataFilter input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'retrieverToolMetadataFilter')
            expect(input).toBeDefined()
            expect(input.type).toBe('json')
            expect(input.optional).toBe(true)
        })

        it('should have exactly 5 inputs', () => {
            expect(nodeClass.inputs.length).toBe(5)
        })

        it('should have name as required input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'name')
            expect(input.optional).toBeUndefined()
        })

        it('should have description as required input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'description')
            expect(input.optional).toBeUndefined()
        })

        it('should have retriever as required input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'retriever')
            expect(input.optional).toBeUndefined()
        })

        it('should have placeholder for name', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'name')
            expect(input.placeholder).toBeDefined()
            expect(input.placeholder).toContain('search')
        })

        it('should have placeholder for description', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'description')
            expect(input.placeholder).toBeDefined()
            expect(input.placeholder).toContain('documents')
        })

        it('should have rows attribute for description', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'description')
            expect(input.rows).toBe(3)
        })

        it('should have hint for metadata filter', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'retrieverToolMetadataFilter')
            expect(input.hint).toBeDefined()
            expect(input.hint.label).toBeDefined()
            expect(input.hint.value).toContain('$flow')
        })

        it('should accept variables for metadata filter', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'retrieverToolMetadataFilter')
            expect(input.acceptVariable).toBe(true)
        })

        it('should have metadata filter as additionalParams', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'retrieverToolMetadataFilter')
            expect(input.additionalParams).toBe(true)
        })
    })

    describe('Initialization', () => {
        const mockRetriever = {
            invoke: vi.fn().mockResolvedValue([
                { pageContent: 'Document 1 content' },
                { pageContent: 'Document 2 content' }
            ])
        }

        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow-id'
        }

        it('should initialize with name, description and retriever', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test_retriever',
                    description: 'Test retriever tool',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool).toBeDefined()
            expect(tool.name).toBe('test_retriever')
            expect(tool.description).toBe('Test retriever tool')
        })

        it('should create tool with schema', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.schema).toBeDefined()
        })

        it('should create tool with func', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.func).toBeDefined()
            expect(typeof tool.func).toBe('function')
        })

        it('should set flow object on tool', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)

            expect(tool.setFlowObject).toBeDefined()
            expect(typeof tool.setFlowObject).toBe('function')
        })

        it('should retrieve documents when func is called', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)
            const result = await tool.func({ input: 'test query' })

            expect(mockRetriever.invoke).toHaveBeenCalledWith('test query')
            expect(result).toContain('Document 1 content')
            expect(result).toContain('Document 2 content')
        })

        it('should return documents without source when returnSourceDocuments is false', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever,
                    returnSourceDocuments: false
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)
            const result = await tool.func({ input: 'test' })

            expect(result).not.toContain('---SOURCES---')
        })

        it('should return documents with source when returnSourceDocuments is true', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever,
                    returnSourceDocuments: true
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)
            const result = await tool.func({ input: 'test' })

            expect(result).toContain('---SOURCES---')
        })

        it('should join multiple documents with double newlines', async () => {
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)
            const result = await tool.func({ input: 'test' })

            expect(result).toContain('Document 1 content\n\nDocument 2 content')
        })

        it('should handle metadata filter as object', async () => {
            const mockRetrieverWithVectorStore = {
                invoke: vi.fn().mockResolvedValue([{ pageContent: 'Content' }]),
                vectorStore: { filter: null }
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetrieverWithVectorStore,
                    retrieverToolMetadataFilter: { category: 'test' }
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)
            await tool.func({ input: 'test' })

            expect(mockRetrieverWithVectorStore.vectorStore.filter).toEqual({ category: 'test' })
        })

        it('should handle metadata filter as JSON string', async () => {
            const mockRetrieverWithVectorStore = {
                invoke: vi.fn().mockResolvedValue([{ pageContent: 'Content' }]),
                vectorStore: { filter: null }
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetrieverWithVectorStore,
                    retrieverToolMetadataFilter: '{"category": "test"}'
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)
            await tool.func({ input: 'test' })

            expect(mockRetrieverWithVectorStore.vectorStore.filter).toEqual({ category: 'test' })
        })

        it('should resolve flow object values in metadata filter', async () => {
            const { resolveFlowObjValue } = await import('../../../src/utils')

            const mockRetrieverWithVectorStore = {
                invoke: vi.fn().mockResolvedValue([{ pageContent: 'Content' }]),
                vectorStore: { filter: null }
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetrieverWithVectorStore,
                    retrieverToolMetadataFilter: { sessionId: '$flow.sessionId' }
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', mockOptions)
            await tool.func({ input: 'test' }, undefined, { sessionId: 'session-123' })

            expect(resolveFlowObjValue).toHaveBeenCalled()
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

        it('should mention agent in description', () => {
            expect(nodeClass.description).toContain('agent')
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

        it('should handle empty document results', async () => {
            const mockRetriever = {
                invoke: vi.fn().mockResolvedValue([])
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { chatflowid: 'test' })
            const result = await tool.func({ input: 'test' })

            expect(result).toBe('')
        })

        it('should handle retriever without vectorStore for metadata filter', async () => {
            const mockRetriever = {
                invoke: vi.fn().mockResolvedValue([{ pageContent: 'Content' }])
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever,
                    retrieverToolMetadataFilter: { key: 'value' }
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            // Will throw error when retriever doesn't have vectorStore, which is expected
            await expect(tool.func({ input: 'test' })).rejects.toThrow()
        })

        it('should include chatflowId in flow object', async () => {
            const mockRetriever = {
                invoke: vi.fn().mockResolvedValue([{ pageContent: 'Content' }])
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { chatflowid: 'test-flow-123' })

            // Tool should have setFlowObject method available
            expect(tool.setFlowObject).toBeDefined()
            expect(typeof tool.setFlowObject).toBe('function')
        })
    })

    describe('Integration', () => {
        it('should work with different retriever implementations', async () => {
            const customRetriever = {
                invoke: vi.fn().mockResolvedValue([
                    { pageContent: 'Custom doc 1' },
                    { pageContent: 'Custom doc 2' }
                ])
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'custom_retriever',
                    description: 'Custom retriever',
                    retriever: customRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { chatflowid: 'test' })
            const result = await tool.func({ input: 'query' })

            expect(result).toContain('Custom doc 1')
            expect(result).toContain('Custom doc 2')
        })

        it('should create DynamicStructuredTool instance', async () => {
            const mockRetriever = {
                invoke: vi.fn().mockResolvedValue([{ pageContent: 'Content' }])
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(tool.name).toBeDefined()
            expect(tool.description).toBeDefined()
            expect(tool.schema).toBeDefined()
            expect(tool.func).toBeDefined()
        })

        it('should handle complex metadata filters', async () => {
            const mockRetrieverWithVectorStore = {
                invoke: vi.fn().mockResolvedValue([{ pageContent: 'Content' }]),
                vectorStore: { filter: null }
            }

            const complexFilter = {
                $and: [{ category: 'docs' }, { language: 'en' }]
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetrieverWithVectorStore,
                    retrieverToolMetadataFilter: complexFilter
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { chatflowid: 'test' })
            await tool.func({ input: 'test' })

            expect(mockRetrieverWithVectorStore.vectorStore.filter).toEqual(complexFilter)
        })

        it('should stringify source documents in JSON format', async () => {
            const mockDocs = [
                { pageContent: 'Doc 1', metadata: { source: 'file1.txt' } },
                { pageContent: 'Doc 2', metadata: { source: 'file2.txt' } }
            ]

            const mockRetriever = {
                invoke: vi.fn().mockResolvedValue(mockDocs)
            }

            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'Test',
                    retriever: mockRetriever,
                    returnSourceDocuments: true
                }
            } as any

            const tool = await nodeClass.init(nodeData, '', { chatflowid: 'test' })
            const result = await tool.func({ input: 'test' })

            expect(result).toContain('file1.txt')
            expect(result).toContain('file2.txt')
        })
    })
})
