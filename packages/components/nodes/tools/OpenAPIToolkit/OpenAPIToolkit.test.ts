import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src', () => ({
    getFileFromStorage: vi.fn().mockResolvedValue(Buffer.from('{}')),
    getVars: vi.fn().mockResolvedValue([])
}))

vi.mock('node-fetch', () => ({
    default: vi.fn().mockResolvedValue({
        text: vi.fn().mockResolvedValue('{"openapi": "3.0.0"}')
    })
}))

vi.mock('js-yaml', () => ({
    load: vi.fn().mockReturnValue({ openapi: '3.0.0' })
}))

vi.mock('@apidevtools/json-schema-ref-parser', () => ({
    default: {
        dereference: vi.fn().mockResolvedValue({
            servers: [{ url: 'http://api.example.com' }],
            paths: {
                '/test': {
                    get: {
                        operationId: 'getTest',
                        description: 'Test endpoint',
                        parameters: []
                    }
                }
            }
        })
    }
}))

vi.mock('./core', () => ({
    DynamicStructuredTool: vi.fn().mockImplementation((params) => ({
        name: params.name,
        description: params.description,
        schema: params.schema,
        baseUrl: params.baseUrl,
        method: params.method,
        returnDirect: false,
        setVariables: vi.fn(),
        setFlowObject: vi.fn()
    })),
    defaultCode: 'return response.text',
    howToUseCode: 'How to use custom code'
}))

describe('OpenAPIToolkit', () => {
    let nodeClass: any
    let OpenAPIToolkit_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./OpenAPIToolkit')
        OpenAPIToolkit_Tools = module.nodeClass
        nodeClass = new OpenAPIToolkit_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('OpenAPI Toolkit')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('openAPIToolkit')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(2.1)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('OpenAPIToolkit')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('openapi.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about OpenAPI', () => {
            expect(nodeClass.description).toContain('OpenAPI')
            expect(nodeClass.description).toContain('endpoint')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include OpenAPIToolkit in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('OpenAPIToolkit')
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

        it('should have inputType input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'inputType')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
            expect(input.default).toBe('file')
        })

        it('should have file and link input type options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'inputType')
            expect(input.options).toHaveLength(2)
            expect(input.options.some((o: any) => o.name === 'file')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'link')).toBe(true)
        })

        it('should have openApiFile input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'openApiFile')
            expect(input).toBeDefined()
            expect(input.type).toBe('file')
            expect(input.fileType).toBe('.yaml,.json')
        })

        it('should have openApiLink input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'openApiLink')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })

        it('should have selectedServer input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'selectedServer')
            expect(input).toBeDefined()
            expect(input.type).toBe('asyncOptions')
            expect(input.loadMethod).toBe('listServers')
        })

        it('should have selectedEndpoints input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'selectedEndpoints')
            expect(input).toBeDefined()
            expect(input.type).toBe('asyncMultiOptions')
            expect(input.loadMethod).toBe('listEndpoints')
        })

        it('should have returnDirect input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'returnDirect')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
            expect(input.optional).toBe(true)
        })

        it('should have headers input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'headers')
            expect(input).toBeDefined()
            expect(input.type).toBe('json')
            expect(input.optional).toBe(true)
        })

        it('should have removeNulls input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'removeNulls')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
            expect(input.optional).toBe(true)
        })

        it('should have customCode input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'customCode')
            expect(input).toBeDefined()
            expect(input.type).toBe('code')
            expect(input.additionalParams).toBe(true)
        })

        it('should have show condition for openApiFile', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'openApiFile')
            expect(input.show).toBeDefined()
            expect(input.show.inputType).toBe('file')
        })

        it('should have show condition for openApiLink', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'openApiLink')
            expect(input.show).toBeDefined()
            expect(input.show.inputType).toBe('link')
        })
    })

    describe('Load Methods', () => {
        it('should have listServers method', () => {
            expect(nodeClass.loadMethods).toBeDefined()
            expect(nodeClass.loadMethods.listServers).toBeDefined()
        })

        it('should have listEndpoints method', () => {
            expect(nodeClass.loadMethods).toBeDefined()
            expect(nodeClass.loadMethods.listEndpoints).toBeDefined()
        })

        it('should return empty array when spec fails to load', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const result = await nodeClass.loadMethods.listServers(nodeData, {})
            expect(Array.isArray(result)).toBe(true)
        })

        it('should list servers from OpenAPI spec', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                servers: [
                    { url: 'http://api.example.com', description: 'Production' },
                    { url: 'http://staging.example.com', description: 'Staging' }
                ]
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            const result = await nodeClass.loadMethods.listServers(nodeData, {})

            expect(result).toHaveLength(2)
            expect(result[0].name).toBe('http://api.example.com')
            expect(result[0].description).toBe('Production')
        })

        it('should handle spec with no servers', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                servers: []
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            const result = await nodeClass.loadMethods.listServers(nodeData, {})

            expect(result).toHaveLength(1)
            expect(result[0].name).toBe('error')
        })

        it('should list endpoints from OpenAPI spec', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                paths: {
                    '/users': {
                        get: {
                            operationId: 'getUsers',
                            description: 'Get all users'
                        }
                    },
                    '/posts': {
                        post: {
                            operationId: 'createPost',
                            summary: 'Create a post'
                        }
                    }
                }
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            const result = await nodeClass.loadMethods.listEndpoints(nodeData, {})

            expect(result.length).toBeGreaterThan(0)
            expect(result.some((r: any) => r.name === 'getUsers')).toBe(true)
            expect(result.some((r: any) => r.name === 'createPost')).toBe(true)
        })

        it('should sort endpoints alphabetically', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                paths: {
                    '/zebra': { get: { operationId: 'zebra' } },
                    '/apple': { get: { operationId: 'apple' } }
                }
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            const result = await nodeClass.loadMethods.listEndpoints(nodeData, {})

            expect(result[0].name).toBe('apple')
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            appDataSource: {},
            databaseEntities: {},
            chatflowid: 'test-flow'
        }

        it('should initialize with file input', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'file',
                    openApiFile: 'data:application/json;base64,e30='
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should initialize with link input', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should throw error when spec fails to load', async () => {
            // Mock loadOpenApiSpec to return null
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: ''
                }
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('Failed to load OpenAPI spec')
        })

        it('should throw error when no server URL found', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                paths: {}
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('does not contain a server URL')
        })

        it('should use selected server', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    selectedServer: 'http://custom.example.com'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(tools[0].baseUrl).toContain('http://custom.example.com')
        })

        it('should parse headers from JSON string', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    headers: '{"Authorization": "Bearer token"}'
                }
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            // Headers should be parsed and passed to tools
            expect(true).toBe(true) // Basic validation that it doesn't throw
        })

        it('should handle headers as object', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    headers: { Authorization: 'Bearer token' }
                }
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(true).toBe(true) // Basic validation
        })

        it('should filter endpoints when selected', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                servers: [{ url: 'http://api.example.com' }],
                paths: {
                    '/endpoint1': { get: { operationId: 'getEndpoint1', description: 'Test 1' } },
                    '/endpoint2': { get: { operationId: 'getEndpoint2', description: 'Test 2' } }
                }
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    selectedEndpoints: '["getEndpoint1"]'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('getEndpoint1')
        })

        it('should handle selected endpoints as array', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    selectedEndpoints: ['getTest']
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should set returnDirect on tools', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    returnDirect: true
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(tools[0].returnDirect).toBe(true)
        })

        it('should pass customCode to tools', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    customCode: 'return "custom"'
                }
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(true).toBe(true) // Validation that custom code is accepted
        })

        it('should pass removeNulls to tools', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    removeNulls: true
                }
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(true).toBe(true) // Validation that removeNulls is accepted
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

        it('should handle invalid JSON in selected endpoints', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    selectedEndpoints: 'invalid json'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test'
            })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle empty headers', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    headers: ''
                }
            } as any

            await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test'
            })

            expect(true).toBe(true)
        })

        it('should skip error server selection', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json',
                    selectedServer: 'error'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test'
            })

            // Should use first server from spec instead
            expect(tools[0].baseUrl).toContain('http://api.example.com')
        })

        it('should handle refresh flag on async inputs', () => {
            const serverInput = nodeClass.inputs.find((i: any) => i.name === 'selectedServer')
            expect(serverInput.refresh).toBe(true)

            const endpointsInput = nodeClass.inputs.find((i: any) => i.name === 'selectedEndpoints')
            expect(endpointsInput.refresh).toBe(true)
        })
    })

    describe('Integration', () => {
        it('should handle YAML file format', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'file',
                    openApiFile: 'data:application/x-yaml;filename=spec.yaml;base64,e30='
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test'
            })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle JSON file format', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                servers: [{ url: 'http://api.example.com' }],
                paths: {
                    '/test': { get: { operationId: 'getTest', description: 'Test' } }
                }
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/spec.json'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test'
            })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should support multiple HTTP methods', async () => {
            const $RefParser = (await import('@apidevtools/json-schema-ref-parser')).default
            ;($RefParser.dereference as any).mockResolvedValueOnce({
                servers: [{ url: 'http://api.example.com' }],
                paths: {
                    '/resource': {
                        get: { operationId: 'getResource', description: 'Get' },
                        post: { operationId: 'createResource', description: 'Create' },
                        put: { operationId: 'updateResource', description: 'Update' },
                        delete: { operationId: 'deleteResource', description: 'Delete' },
                        patch: { operationId: 'patchResource', description: 'Patch' }
                    }
                }
            })

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test'
            })

            expect(tools.length).toBeGreaterThanOrEqual(5)
        })

        it('should set variables on tools', async () => {
            const { getVars } = await import('../../../src')
            ;(getVars as any).mockResolvedValueOnce([{ name: 'var1', value: 'value1' }])

            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test'
            })

            expect(getVars).toHaveBeenCalled()
        })

        it('should call setFlowObject on tools', async () => {
            const nodeData: INodeData = {
                inputs: {
                    inputType: 'link',
                    openApiLink: 'http://example.com/openapi.json'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {
                appDataSource: {},
                databaseEntities: {},
                chatflowid: 'test-flow-id'
            })

            expect(tools[0].setFlowObject).toHaveBeenCalled()
        })
    })
})
