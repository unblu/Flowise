import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../../src/Interface'

// Mock the dependencies
vi.mock('../../../../src/utils', () => ({
    getVars: vi.fn().mockResolvedValue({}),
    prepareSandboxVars: vi.fn((vars) => vars),
    parseJsonBody: vi.fn((str) => JSON.parse(str))
}))

vi.mock('../core', () => ({
    MCPToolkit: vi.fn().mockImplementation(() => ({
        initialize: vi.fn().mockResolvedValue(undefined),
        tools: [
            { name: 'test_tool_1', description: 'Test tool 1' },
            { name: 'test_tool_2', description: 'Test tool 2' }
        ]
    })),
    validateMCPServerConfig: vi.fn()
}))

vi.mock('object-hash', () => ({
    default: vi.fn(() => 'test-hash-123')
}))

describe('CustomMCP', () => {
    let nodeClass: any
    let Custom_MCP: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./CustomMCP')
        Custom_MCP = module.nodeClass
        nodeClass = new Custom_MCP()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Custom MCP')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('customMCP')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.1)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('Custom MCP Tool')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('customMCP.png')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools (MCP)')
        })

        it('should have description', () => {
            expect(nodeClass.description).toContain('MCP')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses).toContain('Tool')
        })

        it('should have documentation link', () => {
            expect(nodeClass.documentation).toBeDefined()
            expect(nodeClass.documentation).toContain('http')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have mcpServerConfig input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'mcpServerConfig')
            expect(input).toBeDefined()
            expect(input.type).toBe('code')
        })

        it('should have mcpActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'mcpActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('asyncMultiOptions')
        })

        it('should have placeholder for mcpServerConfig', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'mcpServerConfig')
            expect(input.placeholder).toBeDefined()
            expect(input.placeholder).toContain('command')
        })

        it('should have hint for mcpServerConfig', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'mcpServerConfig')
            expect(input.hint).toBeDefined()
            expect(input.hint.label).toBe('How to use')
        })

        it('should have refresh option for mcpActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'mcpActions')
            expect(input.refresh).toBe(true)
        })
    })

    describe('Load Methods', () => {
        it('should have listActions method', () => {
            expect(nodeClass.loadMethods).toBeDefined()
            expect(nodeClass.loadMethods.listActions).toBeDefined()
        })

        it('should list available actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            const options: ICommonObject = {
                cachePool: null
            }

            const result = await nodeClass.loadMethods.listActions(nodeData, options)

            expect(Array.isArray(result)).toBe(true)
            expect(result.length).toBeGreaterThan(0)
        })

        it('should format action labels as uppercase', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            const result = await nodeClass.loadMethods.listActions(nodeData, {})

            result.forEach((action: any) => {
                expect(action.label).toBe(action.name.toUpperCase())
            })
        })

        it('should handle errors gracefully', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const result = await nodeClass.loadMethods.listActions(nodeData, {})

            expect(result[0].name).toBe('error')
        })

        it('should sort actions alphabetically', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            const result = await nodeClass.loadMethods.listActions(nodeData, {})

            for (let i = 1; i < result.length; i++) {
                expect(result[i - 1].name.localeCompare(result[i].name)).toBeLessThanOrEqual(0)
            }
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with basic config', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "npx", "args": ["-y", "test"]}',
                    mcpActions: '["test_tool_1"]'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should throw error when no config provided', async () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            await expect(nodeClass.getTools(nodeData, mockOptions)).rejects.toThrow('MCP Server Config is required')
        })

        it('should filter tools by selected actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}',
                    mcpActions: '["test_tool_1"]'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(tools.length).toBe(1)
            expect(tools[0].name).toBe('test_tool_1')
        })

        it('should handle array mcpActions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}',
                    mcpActions: ['test_tool_1', 'test_tool_2']
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(tools.length).toBe(2)
        })

        it('should handle string mcpActions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}',
                    mcpActions: '["test_tool_1", "test_tool_2"]'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(tools.length).toBe(2)
        })
    })

    describe('Get Tools', () => {
        it('should parse JSON config', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "npx", "args": ["-y", "test"]}'
                }
            } as any

            const tools = await nodeClass.getTools(nodeData, {})

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle object config', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: JSON.stringify({ command: 'npx', args: ['-y', 'test'] })
                }
            } as any

            const tools = await nodeClass.getTools(nodeData, {})

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should initialize MCPToolkit', async () => {
            const { MCPToolkit } = await import('../core')

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            await nodeClass.getTools(nodeData, {})

            expect(MCPToolkit).toHaveBeenCalled()
        })

        it('should use stdio protocol by default', async () => {
            const { MCPToolkit } = await import('../core')

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "npx"}'
                }
            } as any

            await nodeClass.getTools(nodeData, {})

            expect(MCPToolkit).toHaveBeenCalledWith(expect.anything(), 'stdio')
        })

        it('should use sse protocol for url-based config', async () => {
            const { MCPToolkit } = await import('../core')

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"url": "https://example.com"}'
                }
            } as any

            await nodeClass.getTools(nodeData, {})

            expect(MCPToolkit).toHaveBeenCalledWith(expect.anything(), 'sse')
        })

        it('should validate server config', async () => {
            const { validateMCPServerConfig } = await import('../core')

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            await nodeClass.getTools(nodeData, {})

            expect(validateMCPServerConfig).toHaveBeenCalled()
        })

        it('should handle variables in config', async () => {
            const { getVars } = await import('../../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test", "env": {"TOKEN": "{{$vars.apiKey}}"}}'
                }
            } as any

            const options = {
                appDataSource: {},
                databaseEntities: {}
            }

            await nodeClass.getTools(nodeData, options)

            expect(getVars).toHaveBeenCalled()
        })

        it('should use cache when available', async () => {
            const mockCache = {
                getMCPCache: vi.fn().mockResolvedValue({
                    tools: [{ name: 'cached_tool' }]
                }),
                addMCPCache: vi.fn()
            }

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            const tools = await nodeClass.getTools(nodeData, { cachePool: mockCache })

            expect(mockCache.getMCPCache).toHaveBeenCalled()
            expect(tools[0].name).toBe('cached_tool')
        })

        it('should add to cache after initialization', async () => {
            const mockCache = {
                getMCPCache: vi.fn().mockResolvedValue(null),
                addMCPCache: vi.fn()
            }

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            await nodeClass.getTools(nodeData, { cachePool: mockCache })

            expect(mockCache.addMCPCache).toHaveBeenCalled()
        })

        it('should generate cache key with workspace', async () => {
            const hash = (await import('object-hash')).default

            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            const options = {
                workspaceId: 'workspace-123',
                cachePool: {
                    getMCPCache: vi.fn().mockResolvedValue(null),
                    addMCPCache: vi.fn()
                }
            }

            await nodeClass.getTools(nodeData, options)

            expect(hash).toHaveBeenCalledWith(
                expect.objectContaining({
                    workspaceId: 'workspace-123'
                })
            )
        })

        it('should throw error on invalid config', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: 'invalid json {'
                }
            } as any

            await expect(nodeClass.getTools(nodeData, {})).rejects.toThrow('Invalid MCP Server Config')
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
        })

        it('should have proper input structure', () => {
            nodeClass.inputs.forEach((input: any) => {
                expect(input.label).toBeDefined()
                expect(input.name).toBeDefined()
                expect(input.type).toBeDefined()
            })
        })

        it('should handle empty mcpActions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}',
                    mcpActions: '[]'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {})

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBe(0)
        })

        it('should handle undefined mcpActions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {})

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle malformed JSON in mcpActions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}',
                    mcpActions: 'invalid json'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {})

            expect(Array.isArray(tools)).toBe(true)
        })
    })

    describe('Integration', () => {
        it('should initialize toolkit and return tools', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "npx", "args": ["-y", "test"]}',
                    mcpActions: '["test_tool_1"]'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {})

            expect(tools.length).toBe(1)
            expect(tools[0].name).toBe('test_tool_1')
        })

        it('should handle complex config with environment', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: JSON.stringify({
                        command: 'docker',
                        args: ['run', '-i', '--rm'],
                        env: {
                            API_KEY: 'test-key'
                        }
                    }),
                    mcpActions: '["test_tool_1"]'
                }
            } as any

            const tools = await nodeClass.init(nodeData, '', {})

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should work with workspace context', async () => {
            const nodeData: INodeData = {
                inputs: {
                    mcpServerConfig: '{"command": "test"}',
                    mcpActions: '["test_tool_1"]'
                }
            } as any

            const options = {
                workspaceId: 'workspace-123',
                cachePool: null
            }

            const tools = await nodeClass.init(nodeData, '', options)

            expect(Array.isArray(tools)).toBe(true)
        })
    })
})
