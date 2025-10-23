import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['Tool', 'StructuredTool']),
    convertSchemaToZod: vi.fn(),
    getVars: vi.fn()
}))

vi.mock('../../../src/secureZodParser', () => ({
    SecureZodSchemaParser: vi.fn()
}))

describe('CustomTool', () => {
    let nodeClass: any
    let CustomTool_Tools: any

    beforeEach(async () => {
        const module = await import('./CustomTool')
        CustomTool_Tools = module.nodeClass
        nodeClass = new CustomTool_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Custom Tool')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('customTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(3.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('CustomTool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('customtool.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about custom tools', () => {
            expect(nodeClass.description).toContain('custom tool')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include CustomTool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('CustomTool')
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

        it('should have selectedTool input', () => {
            const selectedToolInput = nodeClass.inputs.find((input: any) => input.name === 'selectedTool')
            expect(selectedToolInput).toBeDefined()
            expect(selectedToolInput.label).toBe('Select Tool')
            expect(selectedToolInput.type).toBe('asyncOptions')
            expect(selectedToolInput.loadMethod).toBe('listTools')
        })

        it('should have returnDirect input', () => {
            const returnDirectInput = nodeClass.inputs.find((input: any) => input.name === 'returnDirect')
            expect(returnDirectInput).toBeDefined()
            expect(returnDirectInput.type).toBe('boolean')
            expect(returnDirectInput.optional).toBe(true)
        })

        it('should have customToolName hidden input', () => {
            const nameInput = nodeClass.inputs.find((input: any) => input.name === 'customToolName')
            expect(nameInput).toBeDefined()
            expect(nameInput.type).toBe('string')
            expect(nameInput.hidden).toBe(true)
        })

        it('should have customToolDesc hidden input', () => {
            const descInput = nodeClass.inputs.find((input: any) => input.name === 'customToolDesc')
            expect(descInput).toBeDefined()
            expect(descInput.type).toBe('string')
            expect(descInput.hidden).toBe(true)
        })

        it('should have customToolSchema hidden input', () => {
            const schemaInput = nodeClass.inputs.find((input: any) => input.name === 'customToolSchema')
            expect(schemaInput).toBeDefined()
            expect(schemaInput.type).toBe('string')
            expect(schemaInput.hidden).toBe(true)
        })

        it('should have customToolFunc hidden input', () => {
            const funcInput = nodeClass.inputs.find((input: any) => input.name === 'customToolFunc')
            expect(funcInput).toBeDefined()
            expect(funcInput.type).toBe('string')
            expect(funcInput.hidden).toBe(true)
        })

        it('should have all hidden inputs for tool configuration', () => {
            const hiddenInputs = nodeClass.inputs.filter((input: any) => input.hidden === true)
            expect(hiddenInputs.length).toBe(4) // name, desc, schema, func
        })
    })

    describe('Load Methods', () => {
        it('should have loadMethods object', () => {
            expect(nodeClass.loadMethods).toBeDefined()
            expect(typeof nodeClass.loadMethods).toBe('object')
        })

        it('should have listTools method', () => {
            expect(nodeClass.loadMethods.listTools).toBeDefined()
            expect(typeof nodeClass.loadMethods.listTools).toBe('function')
        })

        it('should return empty array when appDataSource is undefined', async () => {
            const nodeData = {} as INodeData
            const options = { appDataSource: undefined }

            const result = await nodeClass.loadMethods.listTools(nodeData, options)

            expect(Array.isArray(result)).toBe(true)
            expect(result.length).toBe(0)
        })

        it('should return empty array when appDataSource is missing', async () => {
            const nodeData = {} as INodeData
            const options = {}

            const result = await nodeClass.loadMethods.listTools(nodeData, options)

            expect(Array.isArray(result)).toBe(true)
            expect(result.length).toBe(0)
        })

        it('should query database and return tools', async () => {
            const mockTools = [
                { id: 'tool1', name: 'Test Tool 1', description: 'Description 1' },
                { id: 'tool2', name: 'Test Tool 2', description: 'Description 2' }
            ]

            const mockRepository = {
                findBy: vi.fn().mockResolvedValue(mockTools)
            }

            const mockAppDataSource = {
                getRepository: vi.fn().mockReturnValue(mockRepository)
            }

            const nodeData = {} as INodeData
            const options = {
                appDataSource: mockAppDataSource,
                databaseEntities: { Tool: 'ToolEntity' }
            }

            const result = await nodeClass.loadMethods.listTools(nodeData, options)

            expect(Array.isArray(result)).toBe(true)
            expect(result.length).toBe(2)
            expect(result[0].label).toBe('Test Tool 1')
            expect(result[0].name).toBe('tool1')
            expect(result[1].label).toBe('Test Tool 2')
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
    })
})
