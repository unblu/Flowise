import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['DynamicStructuredTool', 'Tool']),
    stripHTMLFromToolInput: vi.fn((input) => input),
    parseJsonBody: vi.fn((input) => JSON.parse(input))
}))

vi.mock('./core', () => ({
    desc: 'Use this when you need to execute a PUT request to update data on a website.',
    RequestsPutTool: vi.fn().mockImplementation((params) => ({
        name: params.name || 'requests_put',
        description: params.description,
        url: params.url,
        headers: params.headers,
        body: params.body,
        bodySchema: params.bodySchema,
        maxOutputLength: params.maxOutputLength
    }))
}))

describe('RequestsPut', () => {
    let nodeClass: any
    let RequestsPut_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./RequestsPut')
        RequestsPut_Tools = module.nodeClass
        nodeClass = new RequestsPut_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Requests Put')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('requestsPut')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('RequestsPut')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('put.png')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about HTTP PUT', () => {
            expect(nodeClass.description).toContain('PUT')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include RequestsPut in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('RequestsPut')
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

        it('should have requestsPutUrl input', () => {
            const urlInput = nodeClass.inputs.find((input: any) => input.name === 'requestsPutUrl')
            expect(urlInput).toBeDefined()
            expect(urlInput.label).toBe('URL')
            expect(urlInput.type).toBe('string')
            expect(urlInput.acceptVariable).toBe(true)
        })

        it('should have requestsPutName input', () => {
            const nameInput = nodeClass.inputs.find((input: any) => input.name === 'requestsPutName')
            expect(nameInput).toBeDefined()
            expect(nameInput.type).toBe('string')
            expect(nameInput.default).toBe('requests_put')
            expect(nameInput.optional).toBe(true)
        })

        it('should have requestsPutDescription input', () => {
            const descInput = nodeClass.inputs.find((input: any) => input.name === 'requestsPutDescription')
            expect(descInput).toBeDefined()
            expect(descInput.type).toBe('string')
            expect(descInput.optional).toBe(true)
        })

        it('should have requestsPutHeaders input', () => {
            const headersInput = nodeClass.inputs.find((input: any) => input.name === 'requestsPutHeaders')
            expect(headersInput).toBeDefined()
            expect(headersInput.type).toBe('string')
            expect(headersInput.optional).toBe(true)
            expect(headersInput.acceptVariable).toBe(true)
        })

        it('should have requestPutBody input', () => {
            const bodyInput = nodeClass.inputs.find((input: any) => input.name === 'requestPutBody')
            expect(bodyInput).toBeDefined()
            expect(bodyInput.label).toBe('Body')
            expect(bodyInput.type).toBe('string')
            expect(bodyInput.optional).toBe(true)
            expect(bodyInput.acceptVariable).toBe(true)
        })

        it('should have requestsPutBodySchema input', () => {
            const schemaInput = nodeClass.inputs.find((input: any) => input.name === 'requestsPutBodySchema')
            expect(schemaInput).toBeDefined()
            expect(schemaInput.type).toBe('code')
            expect(schemaInput.optional).toBe(true)
        })

        it('should have requestsPutMaxOutputLength input', () => {
            const maxLengthInput = nodeClass.inputs.find((input: any) => input.name === 'requestsPutMaxOutputLength')
            expect(maxLengthInput).toBeDefined()
            expect(maxLengthInput.type).toBe('number')
            expect(maxLengthInput.default).toBe('2000')
            expect(maxLengthInput.optional).toBe(true)
        })
    })

    describe('Initialization', () => {
        it('should initialize with URL', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
            expect(tool.url).toBe('https://api.example.com/data')
        })

        it('should use custom name', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestsPutName: 'Custom Put'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBe('custom_put')
        })

        it('should sanitize name by converting to lowercase', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    requestsPutName: 'PUT Data'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBe('put_data')
        })

        it('should sanitize name by replacing spaces with underscores', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    requestsPutName: 'my custom name'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBe('my_custom_name')
        })

        it('should remove invalid characters from name', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    requestsPutName: 'test@name#123!'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBe('testname123')
        })

        it('should use custom description', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestsPutDescription: 'Custom description for the tool'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.description).toBe('Custom description for the tool')
        })

        it('should parse headers from JSON string', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestsPutHeaders: '{"Authorization": "Bearer token123"}'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.headers).toEqual({ Authorization: 'Bearer token123' })
        })

        it('should handle headers as object', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestsPutHeaders: { Authorization: 'Bearer token123' }
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.headers).toEqual({ Authorization: 'Bearer token123' })
        })

        it('should parse body from JSON string', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestPutBody: '{"name": "John Doe", "age": 30}'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.body).toEqual({ name: 'John Doe', age: 30 })
        })

        it('should handle body as object', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestPutBody: { name: 'Jane Doe', age: 25 }
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.body).toEqual({ name: 'Jane Doe', age: 25 })
        })

        it('should set bodySchema', async () => {
            const schema = '{"name": {"type": "string", "required": true}}'
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestsPutBodySchema: schema
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.bodySchema).toBe(schema)
        })

        it('should set maxOutputLength as number', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com/data',
                    requestsPutMaxOutputLength: '5000'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.maxOutputLength).toBe(5000)
        })

        it('should handle legacy url input parameter', async () => {
            const nodeData: INodeData = {
                inputs: {
                    url: 'https://api.example.com/legacy'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.url).toBe('https://api.example.com/legacy')
        })

        it('should handle legacy name input parameter', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    name: 'legacy_name'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.name).toBe('legacy_name')
        })

        it('should handle legacy description input parameter', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    description: 'Legacy description'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.description).toBe('Legacy description')
        })

        it('should handle legacy headers input parameter', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    headers: '{"X-Custom": "value"}'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.headers).toEqual({ 'X-Custom': 'value' })
        })

        it('should handle legacy body input parameter', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    body: '{"data": "value"}'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.body).toEqual({ data: 'value' })
        })

        it('should handle legacy maxOutputLength input parameter', async () => {
            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    maxOutputLength: '3000'
                }
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool.maxOutputLength).toBe(3000)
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

        it('should handle empty inputs', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const tool = await nodeClass.init(nodeData)

            expect(tool).toBeDefined()
        })

        it('should strip HTML from URL input', async () => {
            const { stripHTMLFromToolInput } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: '<script>alert("xss")</script>https://api.example.com'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(stripHTMLFromToolInput).toHaveBeenCalled()
        })

        it('should strip HTML from headers input', async () => {
            const { stripHTMLFromToolInput } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    requestsPutHeaders: '{"Authorization": "Bearer token"}'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(stripHTMLFromToolInput).toHaveBeenCalled()
        })

        it('should strip HTML from bodySchema input', async () => {
            const { stripHTMLFromToolInput } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    requestsPutUrl: 'https://api.example.com',
                    requestsPutBodySchema: '{"name": {"type": "string"}}'
                }
            } as any

            await nodeClass.init(nodeData)

            expect(stripHTMLFromToolInput).toHaveBeenCalled()
        })
    })

    describe('Input Configuration', () => {
        it('should mark URL as required by not having optional flag', () => {
            const urlInput = nodeClass.inputs.find((i: any) => i.name === 'requestsPutUrl')
            expect(urlInput.optional).toBeUndefined()
        })

        it('should mark other inputs as additionalParams', () => {
            const additionalInputs = ['requestsPutName', 'requestsPutDescription', 'requestsPutHeaders', 'requestsPutMaxOutputLength']
            additionalInputs.forEach((inputName) => {
                const input = nodeClass.inputs.find((i: any) => i.name === inputName)
                expect(input.additionalParams).toBe(true)
            })
        })

        it('should have placeholder for headers', () => {
            const headersInput = nodeClass.inputs.find((i: any) => i.name === 'requestsPutHeaders')
            expect(headersInput.placeholder).toBeDefined()
            expect(headersInput.placeholder).toContain('Authorization')
        })

        it('should have placeholder for body', () => {
            const bodyInput = nodeClass.inputs.find((i: any) => i.name === 'requestPutBody')
            expect(bodyInput.placeholder).toBeDefined()
            expect(bodyInput.placeholder).toContain('name')
        })

        it('should have placeholder for body schema', () => {
            const schemaInput = nodeClass.inputs.find((i: any) => i.name === 'requestsPutBodySchema')
            expect(schemaInput.placeholder).toBeDefined()
            expect(schemaInput.placeholder).toContain('type')
        })

        it('should describe body override behavior', () => {
            const bodyInput = nodeClass.inputs.find((i: any) => i.name === 'requestPutBody')
            expect(bodyInput.description).toContain('override')
        })
    })
})
