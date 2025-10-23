import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['DynamicTool', 'Tool']),
    handleEscapeCharacters: vi.fn((input) => input)
}))

vi.mock('./core', () => ({
    ChainTool: vi.fn().mockImplementation((params) => ({
        name: params.name,
        description: params.description,
        chain: params.chain,
        returnDirect: params.returnDirect
    }))
}))

describe('ChainTool', () => {
    let nodeClass: any
    let ChainTool_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./ChainTool')
        ChainTool_Tools = module.nodeClass
        nodeClass = new ChainTool_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Chain Tool')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('chainTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('ChainTool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('chaintool.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about chain as tool', () => {
            expect(nodeClass.description).toContain('chain')
            expect(nodeClass.description).toContain('tool')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include ChainTool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('ChainTool')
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

        it('should have name input', () => {
            const nameInput = nodeClass.inputs.find((input: any) => input.name === 'name')
            expect(nameInput).toBeDefined()
            expect(nameInput.label).toBe('Chain Name')
            expect(nameInput.type).toBe('string')
        })

        it('should have description input', () => {
            const descInput = nodeClass.inputs.find((input: any) => input.name === 'description')
            expect(descInput).toBeDefined()
            expect(descInput.label).toBe('Chain Description')
            expect(descInput.type).toBe('string')
        })

        it('should have returnDirect input', () => {
            const returnInput = nodeClass.inputs.find((input: any) => input.name === 'returnDirect')
            expect(returnInput).toBeDefined()
            expect(returnInput.label).toBe('Return Direct')
            expect(returnInput.type).toBe('boolean')
            expect(returnInput.optional).toBe(true)
        })

        it('should have baseChain input', () => {
            const chainInput = nodeClass.inputs.find((input: any) => input.name === 'baseChain')
            expect(chainInput).toBeDefined()
            expect(chainInput.label).toBe('Base Chain')
            expect(chainInput.type).toBe('BaseChain')
        })

        it('should have exactly 4 inputs', () => {
            expect(nodeClass.inputs.length).toBe(4)
        })

        it('should have name as required input', () => {
            const nameInput = nodeClass.inputs.find((input: any) => input.name === 'name')
            expect(nameInput.optional).toBeUndefined()
        })

        it('should have description as required input', () => {
            const descInput = nodeClass.inputs.find((input: any) => input.name === 'description')
            expect(descInput.optional).toBeUndefined()
        })

        it('should have baseChain as required input', () => {
            const chainInput = nodeClass.inputs.find((input: any) => input.name === 'baseChain')
            expect(chainInput.optional).toBeUndefined()
        })

        it('should have placeholder for name', () => {
            const nameInput = nodeClass.inputs.find((input: any) => input.name === 'name')
            expect(nameInput.placeholder).toBeDefined()
            expect(nameInput.placeholder).toContain('state-of-union-qa')
        })

        it('should have placeholder for description', () => {
            const descInput = nodeClass.inputs.find((input: any) => input.name === 'description')
            expect(descInput.placeholder).toBeDefined()
            expect(descInput.placeholder).toContain('State of the Union')
        })

        it('should have rows attribute for description', () => {
            const descInput = nodeClass.inputs.find((input: any) => input.name === 'description')
            expect(descInput.rows).toBe(3)
        })
    })

    describe('Initialization', () => {
        it('should initialize with name, description and chain', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'test-chain',
                    description: 'A test chain tool',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.name).toBe('test-chain')
            expect(tool.description).toBe('A test chain tool')
            expect(tool.chain).toBe(mockChain)
        })

        it('should pass chain to ChainTool', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'my-chain',
                    description: 'My chain description',
                    baseChain: mockChain
                }
            } as any

            await nodeClass.init(nodeData)

            const { ChainTool } = await import('./core')
            expect(ChainTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    chain: mockChain
                })
            )
        })

        it('should pass name to ChainTool', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'custom-name',
                    description: 'Description',
                    baseChain: mockChain
                }
            } as any

            await nodeClass.init(nodeData)

            const { ChainTool } = await import('./core')
            expect(ChainTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: 'custom-name'
                })
            )
        })

        it('should pass description to ChainTool', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'chain',
                    description: 'Custom description text',
                    baseChain: mockChain
                }
            } as any

            await nodeClass.init(nodeData)

            const { ChainTool } = await import('./core')
            expect(ChainTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    description: 'Custom description text'
                })
            )
        })

        it('should not include returnDirect when false', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'chain',
                    description: 'Description',
                    baseChain: mockChain,
                    returnDirect: false
                }
            } as any

            await nodeClass.init(nodeData)

            const { ChainTool } = await import('./core')
            const callArgs = (ChainTool as any).mock.calls[0][0]
            expect(callArgs.returnDirect).toBeUndefined()
        })

        it('should include returnDirect when true', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'chain',
                    description: 'Description',
                    baseChain: mockChain,
                    returnDirect: true
                }
            } as any

            await nodeClass.init(nodeData)

            const { ChainTool } = await import('./core')
            expect(ChainTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    returnDirect: true
                })
            )
        })

        it('should handle different chain types', async () => {
            const mockChain = {
                call: vi.fn(),
                run: vi.fn(),
                _chainType: 'llm_chain'
            }
            const nodeData: INodeData = {
                inputs: {
                    name: 'llm-chain',
                    description: 'LLM chain tool',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.chain).toBe(mockChain)
        })

        it('should handle chains with prompt values', async () => {
            const mockChain = {
                call: vi.fn(),
                run: vi.fn(),
                prompt: {
                    promptValues: { input: 'test' }
                }
            }
            const nodeData: INodeData = {
                inputs: {
                    name: 'prompt-chain',
                    description: 'Prompt chain tool',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.chain).toBe(mockChain)
        })

        it('should handle hyphenated names', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'state-of-union-qa',
                    description: 'State of Union QA',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBe('state-of-union-qa')
        })

        it('should handle multi-line descriptions', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'chain',
                    description: 'Line 1\nLine 2\nLine 3',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.description).toBe('Line 1\nLine 2\nLine 3')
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

        it('should use ChainTool from core', async () => {
            const { ChainTool } = await import('./core')
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'test',
                    description: 'test',
                    baseChain: mockChain
                }
            } as any

            await nodeClass.init(nodeData)

            expect(ChainTool).toHaveBeenCalled()
        })

        it('should handle empty name gracefully', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: '',
                    description: 'Description',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.name).toBe('')
        })

        it('should handle empty description gracefully', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'chain',
                    description: '',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.description).toBe('')
        })

        it('should handle undefined returnDirect', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'chain',
                    description: 'Description',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.returnDirect).toBeUndefined()
        })
    })

    describe('Integration', () => {
        it('should work with BaseChain interface', async () => {
            const mockChain = {
                call: vi.fn().mockResolvedValue({ text: 'result' }),
                run: vi.fn().mockResolvedValue('result')
            }
            const nodeData: INodeData = {
                inputs: {
                    name: 'integration-chain',
                    description: 'Integration test chain',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.chain).toHaveProperty('call')
            expect(tool.chain).toHaveProperty('run')
        })

        it('should create a functional chain tool', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'functional-chain',
                    description: 'Functional chain tool',
                    baseChain: mockChain
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBeDefined()
            expect(tool.description).toBeDefined()
            expect(tool.chain).toBeDefined()
        })

        it('should support return direct mode', async () => {
            const mockChain = { call: vi.fn(), run: vi.fn() }
            const nodeData: INodeData = {
                inputs: {
                    name: 'direct-chain',
                    description: 'Direct return chain',
                    baseChain: mockChain,
                    returnDirect: true
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.returnDirect).toBe(true)
        })
    })
})
