import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['WebBrowser', 'Tool'])
}))

vi.mock('langchain/tools/webbrowser', () => ({
    WebBrowser: vi.fn().mockImplementation((config) => ({
        model: config.model,
        embeddings: config.embeddings,
        name: 'web-browser',
        description: 'A tool for browsing the web'
    }))
}))

describe('WebBrowser', () => {
    let nodeClass: any
    let WebBrowser_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./WebBrowser')
        WebBrowser_Tools = module.nodeClass
        nodeClass = new WebBrowser_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Web Browser')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('webBrowser')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('WebBrowser')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('webBrowser.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about web browsing', () => {
            expect(nodeClass.description).toContain('website')
            expect(nodeClass.description).toContain('extract')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include WebBrowser in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('WebBrowser')
        })

        it('should include Tool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('Tool')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have model input', () => {
            const modelInput = nodeClass.inputs.find((input: any) => input.name === 'model')
            expect(modelInput).toBeDefined()
            expect(modelInput.label).toBe('Language Model')
            expect(modelInput.type).toBe('BaseLanguageModel')
        })

        it('should have embeddings input', () => {
            const embeddingsInput = nodeClass.inputs.find((input: any) => input.name === 'embeddings')
            expect(embeddingsInput).toBeDefined()
            expect(embeddingsInput.label).toBe('Embeddings')
            expect(embeddingsInput.type).toBe('Embeddings')
        })

        it('should have exactly 2 inputs', () => {
            expect(nodeClass.inputs.length).toBe(2)
        })

        it('should have model as required input', () => {
            const modelInput = nodeClass.inputs.find((input: any) => input.name === 'model')
            expect(modelInput.optional).toBeUndefined()
        })

        it('should have embeddings as required input', () => {
            const embeddingsInput = nodeClass.inputs.find((input: any) => input.name === 'embeddings')
            expect(embeddingsInput.optional).toBeUndefined()
        })
    })

    describe('Initialization', () => {
        it('should initialize with model and embeddings', async () => {
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.model).toBe(mockModel)
            expect(tool.embeddings).toBe(mockEmbeddings)
        })

        it('should pass model to WebBrowser', async () => {
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            await nodeClass.init(nodeData)

            const { WebBrowser } = await import('langchain/tools/webbrowser')
            expect(WebBrowser).toHaveBeenCalledWith(
                expect.objectContaining({
                    model: mockModel
                })
            )
        })

        it('should pass embeddings to WebBrowser', async () => {
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            await nodeClass.init(nodeData)

            const { WebBrowser } = await import('langchain/tools/webbrowser')
            expect(WebBrowser).toHaveBeenCalledWith(
                expect.objectContaining({
                    embeddings: mockEmbeddings
                })
            )
        })

        it('should create WebBrowser instance', async () => {
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBe('web-browser')
        })

        it('should handle different model types', async () => {
            const mockModel = {
                invoke: vi.fn(),
                _modelType: 'chat',
                _llmType: 'openai'
            }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.model).toBe(mockModel)
        })

        it('should handle different embedding types', async () => {
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = {
                embedQuery: vi.fn(),
                embedDocuments: vi.fn()
            }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.embeddings).toBe(mockEmbeddings)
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

        it('should use LangChain WebBrowser', async () => {
            const { WebBrowser } = await import('langchain/tools/webbrowser')
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            await nodeClass.init(nodeData)

            expect(WebBrowser).toHaveBeenCalled()
        })

        it('should pass both required parameters', async () => {
            const { WebBrowser } = await import('langchain/tools/webbrowser')
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            await nodeClass.init(nodeData)

            expect(WebBrowser).toHaveBeenCalledWith({
                model: mockModel,
                embeddings: mockEmbeddings
            })
        })
    })

    describe('Integration', () => {
        it('should work with BaseLanguageModel interface', async () => {
            const mockModel = {
                invoke: vi.fn(),
                call: vi.fn()
            }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.model).toHaveProperty('invoke')
        })

        it('should work with Embeddings interface', async () => {
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = {
                embedQuery: vi.fn(),
                embedDocuments: vi.fn()
            }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.embeddings).toHaveProperty('embedQuery')
        })

        it('should create a functional web browser tool', async () => {
            const mockModel = { invoke: vi.fn() }
            const mockEmbeddings = { embedQuery: vi.fn() }

            const nodeData: INodeData = {
                inputs: {
                    model: mockModel,
                    embeddings: mockEmbeddings
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBeDefined()
            expect(tool.description).toBeDefined()
        })
    })
})
