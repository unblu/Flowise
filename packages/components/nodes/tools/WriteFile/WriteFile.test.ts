import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['StructuredTool', 'Tool']),
    getUserHome: vi.fn(() => '/mock/home')
}))

vi.mock('../../../src/SecureFileStore', () => {
    const mockSecureFileStore = vi.fn().mockImplementation((config) => ({
        writeFile: vi.fn().mockResolvedValue(undefined),
        config
    }))
    mockSecureFileStore.createUnsecure = vi.fn().mockReturnValue({
        writeFile: vi.fn().mockResolvedValue(undefined)
    })
    return {
        SecureFileStore: mockSecureFileStore,
        FileSecurityConfig: {}
    }
})

describe('WriteFile', () => {
    let nodeClass: any
    let WriteFile_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./WriteFile')
        WriteFile_Tools = module.nodeClass
        nodeClass = new WriteFile_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Write File')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('writeFile')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(2.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('WriteFile')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('writefile.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about writing files', () => {
            expect(nodeClass.description).toContain('Write file')
        })

        it('should have security warning', () => {
            expect(nodeClass.warning).toBeDefined()
            expect(nodeClass.warning).toContain('write files to the disk')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include WriteFile in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('WriteFile')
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

        it('should have workspacePath input', () => {
            const workspacePathInput = nodeClass.inputs.find((input: any) => input.name === 'workspacePath')
            expect(workspacePathInput).toBeDefined()
            expect(workspacePathInput.label).toBe('Workspace Path')
            expect(workspacePathInput.type).toBe('string')
            expect(workspacePathInput.optional).toBe(true)
        })

        it('should have enforceWorkspaceBoundaries input', () => {
            const enforceInput = nodeClass.inputs.find((input: any) => input.name === 'enforceWorkspaceBoundaries')
            expect(enforceInput).toBeDefined()
            expect(enforceInput.type).toBe('boolean')
            expect(enforceInput.default).toBe(true)
            expect(enforceInput.optional).toBe(true)
        })

        it('should have maxFileSize input', () => {
            const maxFileSizeInput = nodeClass.inputs.find((input: any) => input.name === 'maxFileSize')
            expect(maxFileSizeInput).toBeDefined()
            expect(maxFileSizeInput.type).toBe('number')
            expect(maxFileSizeInput.default).toBe(10)
            expect(maxFileSizeInput.optional).toBe(true)
        })

        it('should have allowedExtensions input', () => {
            const allowedExtInput = nodeClass.inputs.find((input: any) => input.name === 'allowedExtensions')
            expect(allowedExtInput).toBeDefined()
            expect(allowedExtInput.type).toBe('string')
            expect(allowedExtInput.optional).toBe(true)
        })

        it('should have all security-related inputs', () => {
            const securityInputs = nodeClass.inputs.filter((input: any) =>
                ['workspacePath', 'enforceWorkspaceBoundaries', 'maxFileSize', 'allowedExtensions'].includes(input.name)
            )
            expect(securityInputs.length).toBe(4)
        })
    })

    describe('Initialization with Workspace Path', () => {
        it('should initialize with workspace path', async () => {
            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace',
                    enforceWorkspaceBoundaries: true,
                    maxFileSize: 5,
                    allowedExtensions: '.txt,.json'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.name).toBe('write_file')
            expect(tool.description).toBe('Write file to disk')
        })

        it('should convert maxFileSize from MB to bytes', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace',
                    maxFileSize: 5
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    maxFileSize: 5 * 1024 * 1024
                })
            )
        })

        it('should parse allowed extensions correctly', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace',
                    allowedExtensions: '.txt, .json, .md'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    allowedExtensions: ['.txt', '.json', '.md']
                })
            )
        })

        it('should handle empty allowedExtensions', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace',
                    allowedExtensions: ''
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    allowedExtensions: undefined
                })
            )
        })

        it('should enforce workspace boundaries by default', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    enforceWorkspaceBoundaries: true
                })
            )
        })

        it('should allow disabling workspace boundaries', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace',
                    enforceWorkspaceBoundaries: false
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    enforceWorkspaceBoundaries: false
                })
            )
        })
    })

    describe('Initialization without Workspace Path', () => {
        it('should use fallback workspace when no path provided', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')
            const { getUserHome } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {}
            } as any

            await nodeClass.init(nodeData)

            expect(getUserHome).toHaveBeenCalled()
            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    enforceWorkspaceBoundaries: true
                })
            )
        })

        it('should create unsecure store when boundaries disabled without workspace', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    enforceWorkspaceBoundaries: false
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore.createUnsecure).toHaveBeenCalled()
        })

        it('should apply maxFileSize to fallback workspace', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    maxFileSize: 3
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    maxFileSize: 3 * 1024 * 1024
                })
            )
        })

        it('should apply allowedExtensions to fallback workspace', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    allowedExtensions: '.txt,.md'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    allowedExtensions: ['.txt', '.md']
                })
            )
        })
    })

    describe('WriteFileTool Functionality', () => {
        it('should create tool with correct schema', async () => {
            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.schema).toBeDefined()
            expect(tool.schema.shape).toBeDefined()
        })

        it('should have file_path and text in schema', async () => {
            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.schema.shape.file_path).toBeDefined()
            expect(tool.schema.shape.text).toBeDefined()
        })

        it('should call store.writeFile when invoked', async () => {
            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace'
                }
            } as any

            const tool = await nodeClass.init(nodeData)
            const result = await tool._call({ file_path: 'test.txt', text: 'hello world' })

            expect(result).toContain('File written to test.txt successfully')
            expect(tool.store.writeFile).toHaveBeenCalledWith('test.txt', 'hello world')
        })

        it('should return success message with file path', async () => {
            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace'
                }
            } as any

            const tool = await nodeClass.init(nodeData)
            const result = await tool._call({ file_path: 'output.json', text: '{"data": "value"}' })

            expect(result).toBe('File written to output.json successfully.')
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
            expect(nodeClass.warning).toBeDefined()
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

        it('should handle undefined maxFileSize', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    maxFileSize: undefined
                })
            )
        })

        it('should trim whitespace from extensions', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace',
                    allowedExtensions: '  .txt  ,  .json  '
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    allowedExtensions: ['.txt', '.json']
                })
            )
        })

        it('should convert extensions to lowercase', async () => {
            const { SecureFileStore } = await import('../../../src/SecureFileStore')

            const nodeData: INodeData = {
                inputs: {
                    workspacePath: '/test/workspace',
                    allowedExtensions: '.TXT,.JSON,.MD'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(SecureFileStore).toHaveBeenCalledWith(
                expect.objectContaining({
                    allowedExtensions: ['.txt', '.json', '.md']
                })
            )
        })
    })

    describe('Security Features', () => {
        it('should have security warning in properties', () => {
            expect(nodeClass.warning).toContain('caution')
        })

        it('should default to secure configuration', () => {
            const enforceInput = nodeClass.inputs.find((i: any) => i.name === 'enforceWorkspaceBoundaries')
            expect(enforceInput.default).toBe(true)
        })

        it('should have reasonable default file size limit', () => {
            const maxFileSizeInput = nodeClass.inputs.find((i: any) => i.name === 'maxFileSize')
            expect(maxFileSizeInput.default).toBe(10)
        })

        it('should describe security implications in input descriptions', () => {
            const enforceInput = nodeClass.inputs.find((i: any) => i.name === 'enforceWorkspaceBoundaries')
            expect(enforceInput.description).toContain('security')
        })
    })
})
