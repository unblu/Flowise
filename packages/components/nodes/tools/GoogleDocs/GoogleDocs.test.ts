import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getCredentialData: vi.fn().mockResolvedValue({ access_token: 'test-token' }),
    getCredentialParam: vi.fn((param) => (param === 'access_token' ? 'test-token' : null)),
    refreshOAuth2Token: vi.fn((id, data) => Promise.resolve(data)),
    convertMultiOptionsToStringArray: vi.fn((input) => {
        if (Array.isArray(input)) return input
        if (typeof input === 'string') return [input]
        return []
    })
}))

vi.mock('./core', () => ({
    createGoogleDocsTools: vi.fn((config) => [
        { name: 'docs_tool_1', accessToken: config.accessToken },
        { name: 'docs_tool_2', accessToken: config.accessToken }
    ])
}))

describe('GoogleDocs', () => {
    let nodeClass: any
    let GoogleDocs_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./GoogleDocs')
        GoogleDocs_Tools = module.nodeClass
        nodeClass = new GoogleDocs_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Google Docs')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('googleDocsTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('GoogleDocs')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('google-docs.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about Google Docs', () => {
            expect(nodeClass.description).toContain('Google Docs')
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

        it('should use googleDocsOAuth2 credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('googleDocsOAuth2')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have actions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'actions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have document action options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'actions')
            expect(input.options.length).toBeGreaterThan(0)
            expect(input.options.some((o: any) => o.name === 'createDocument')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'getDocument')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'updateDocument')).toBe(true)
        })

        it('should have text manipulation actions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'actions')
            expect(input.options.some((o: any) => o.name === 'insertText')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'replaceText')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'appendText')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'getTextContent')).toBe(true)
        })

        it('should have media and table actions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'actions')
            expect(input.options.some((o: any) => o.name === 'insertImage')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'createTable')).toBe(true)
        })

        it('should have documentId input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'documentId')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })

        it('should have title input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'title')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })

        it('should have text input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'text')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })

        it('should have index input with default', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'index')
            expect(input).toBeDefined()
            expect(input.type).toBe('number')
            expect(input.default).toBe(1)
        })

        it('should have replaceText and newText inputs', () => {
            const replaceInput = nodeClass.inputs.find((i: any) => i.name === 'replaceText')
            const newInput = nodeClass.inputs.find((i: any) => i.name === 'newText')
            expect(replaceInput).toBeDefined()
            expect(newInput).toBeDefined()
        })

        it('should have matchCase input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'matchCase')
            expect(input).toBeDefined()
            expect(input.type).toBe('boolean')
            expect(input.default).toBe(false)
        })

        it('should have imageUrl input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'imageUrl')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })

        it('should have table dimension inputs', () => {
            const rowsInput = nodeClass.inputs.find((i: any) => i.name === 'rows')
            const colsInput = nodeClass.inputs.find((i: any) => i.name === 'columns')
            expect(rowsInput).toBeDefined()
            expect(colsInput).toBeDefined()
            expect(rowsInput.type).toBe('number')
            expect(colsInput.type).toBe('number')
        })

        it('should have show conditions for documentId', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'documentId')
            expect(input.show).toBeDefined()
            expect(input.show.actions).toBeDefined()
            expect(input.show.actions).toContain('getDocument')
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with basic actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBeGreaterThan(0)
        })

        it('should throw error when no access token', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockReturnValueOnce(null)

            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No access token')
        })

        it('should refresh OAuth2 token', async () => {
            const { refreshOAuth2Token } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    actions: ['getDocument']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(refreshOAuth2Token).toHaveBeenCalled()
        })

        it('should pass accessToken to createGoogleDocsTools', async () => {
            const { createGoogleDocsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleDocsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    accessToken: 'test-token'
                })
            )
        })

        it('should pass actions to createGoogleDocsTools', async () => {
            const { createGoogleDocsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument', 'getDocument']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleDocsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    actions: expect.any(Array)
                })
            )
        })

        it('should pass default parameters to createGoogleDocsTools', async () => {
            const { createGoogleDocsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument'],
                    title: 'Test Document',
                    text: 'Hello World'
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleDocsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    defaultParams: expect.objectContaining({
                        title: 'Test Document',
                        text: 'Hello World'
                    })
                })
            )
        })
    })

    describe('Transform Node Inputs', () => {
        it('should transform document parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    documentId: 'doc-123',
                    title: 'My Document'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.documentId).toBe('doc-123')
            expect(params.title).toBe('My Document')
        })

        it('should transform text parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    text: 'Sample text',
                    index: 5,
                    replaceText: 'old',
                    newText: 'new',
                    matchCase: true
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.text).toBe('Sample text')
            expect(params.index).toBe(5)
            expect(params.replaceText).toBe('old')
            expect(params.newText).toBe('new')
            expect(params.matchCase).toBe(true)
        })

        it('should transform media parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    imageUrl: 'https://example.com/image.png',
                    rows: 3,
                    columns: 4
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.imageUrl).toBe('https://example.com/image.png')
            expect(params.rows).toBe(3)
            expect(params.columns).toBe(4)
        })

        it('should handle missing parameters', () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(Object.keys(params).length).toBe(0)
        })

        it('should handle false matchCase value', () => {
            const nodeData: INodeData = {
                inputs: {
                    matchCase: false
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.matchCase).toBe(false)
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

        it('should handle empty actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    actions: []
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle all action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'actions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('createDocument')
            expect(actionNames).toContain('getDocument')
            expect(actionNames).toContain('updateDocument')
            expect(actionNames).toContain('insertText')
            expect(actionNames).toContain('replaceText')
            expect(actionNames).toContain('appendText')
            expect(actionNames).toContain('getTextContent')
            expect(actionNames).toContain('insertImage')
            expect(actionNames).toContain('createTable')
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialData } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument']
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tools with access token', async () => {
            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            tools.forEach((tool: any) => {
                expect(tool.accessToken).toBe('test-token')
            })
        })

        it('should support multiple actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument', 'insertText', 'appendText']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle complex document creation', async () => {
            const { createGoogleDocsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    actions: ['createDocument'],
                    title: 'Project Report',
                    text: 'Introduction text',
                    index: 1,
                    imageUrl: 'https://example.com/logo.png',
                    rows: 5,
                    columns: 3
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(createGoogleDocsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    defaultParams: expect.objectContaining({
                        title: 'Project Report',
                        text: 'Introduction text',
                        index: 1,
                        imageUrl: 'https://example.com/logo.png',
                        rows: 5,
                        columns: 3
                    })
                })
            )
        })
    })
})
