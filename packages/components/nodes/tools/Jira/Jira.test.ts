import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getCredentialData: vi.fn().mockResolvedValue({
        username: 'test-user',
        accessToken: 'test-token'
    }),
    getCredentialParam: vi.fn((param) => {
        if (param === 'username') return 'test-user'
        if (param === 'accessToken') return 'test-token'
        return null
    }),
    convertMultiOptionsToStringArray: vi.fn((input) => {
        if (Array.isArray(input)) return input
        if (typeof input === 'string') return [input]
        return []
    })
}))

vi.mock('./core', () => ({
    createJiraTools: vi.fn((config) => [
        {
            name: 'jira_tool_1',
            username: config.username,
            accessToken: config.accessToken,
            jiraHost: config.jiraHost
        },
        {
            name: 'jira_tool_2',
            username: config.username,
            accessToken: config.accessToken,
            jiraHost: config.jiraHost
        }
    ])
}))

describe('Jira', () => {
    let nodeClass: any
    let Jira_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./Jira')
        Jira_Tools = module.nodeClass
        nodeClass = new Jira_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Jira')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('jiraTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('Jira')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('jira.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about Jira', () => {
            expect(nodeClass.description).toContain('Jira')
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

        it('should use jiraApi credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('jiraApi')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have jiraHost input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'jiraHost')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
            expect(input.placeholder).toContain('atlassian.net')
        })

        it('should have jiraType input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'jiraType')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
        })

        it('should have 3 jira type options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'jiraType')
            expect(input.options).toHaveLength(3)
            expect(input.options.some((o: any) => o.name === 'issues')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'comments')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'users')).toBe(true)
        })

        it('should have issueActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'issueActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have commentActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'commentActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have userActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'userActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have show condition for issueActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'issueActions')
            expect(input.show).toBeDefined()
            expect(input.show.jiraType).toContain('issues')
        })

        it('should have issue action options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'issueActions')
            expect(input.options.length).toBeGreaterThan(0)
            expect(input.options.some((o: any) => o.name === 'listIssues')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'createIssue')).toBe(true)
        })

        it('should have projectKey parameter', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'projectKey')
            expect(input).toBeDefined()
            expect(input.optional).toBe(true)
            expect(input.additionalParams).toBe(true)
        })

        it('should have jqlQuery parameter', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'jqlQuery')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with issues type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['listIssues']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBeGreaterThan(0)
        })

        it('should initialize with comments type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'comments',
                    commentActions: ['listComments']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should initialize with users type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'users',
                    userActions: ['searchUsers']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should throw error when no username', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return null
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['listIssues']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No username')
        })

        it('should throw error when no access token', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return null
                return null
            })

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['listIssues']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No access token')
        })

        it('should throw error when no jira host', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const nodeData: INodeData = {
                inputs: {
                    jiraType: 'issues',
                    issueActions: ['listIssues']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No Jira host')
        })

        it('should pass credentials to createJiraTools', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const { createJiraTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['listIssues']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createJiraTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    username: 'test-user',
                    accessToken: 'test-token',
                    jiraHost: 'https://test.atlassian.net'
                })
            )
        })

        it('should pass actions to createJiraTools', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const { createJiraTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['createIssue', 'listIssues']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createJiraTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    actions: expect.any(Array)
                })
            )
        })

        it('should pass default parameters to createJiraTools', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const { createJiraTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['listIssues'],
                    projectKey: 'PROJ',
                    jqlQuery: 'status = "To Do"'
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createJiraTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    defaultParams: expect.objectContaining({
                        projectKey: 'PROJ',
                        jqlQuery: 'status = "To Do"'
                    })
                })
            )
        })
    })

    describe('Transform Node Inputs', () => {
        it('should transform issue parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    projectKey: 'PROJ',
                    issueType: 'Bug',
                    issueSummary: 'Test Issue',
                    issueDescription: 'Test Description',
                    issuePriority: 'High'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.projectKey).toBe('PROJ')
            expect(params.issueType).toBe('Bug')
            expect(params.issueSummary).toBe('Test Issue')
            expect(params.issueDescription).toBe('Test Description')
            expect(params.issuePriority).toBe('High')
        })

        it('should transform comment parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    commentIssueKey: 'PROJ-123',
                    commentText: 'Test comment',
                    commentId: 'comment-1'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.commentIssueKey).toBe('PROJ-123')
            expect(params.commentText).toBe('Test comment')
            expect(params.commentId).toBe('comment-1')
        })

        it('should transform user parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    userQuery: 'john.doe',
                    userAccountId: 'user-123',
                    userEmail: 'john@example.com',
                    userDisplayName: 'John Doe'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.userQuery).toBe('john.doe')
            expect(params.userAccountId).toBe('user-123')
            expect(params.userEmail).toBe('john@example.com')
            expect(params.userDisplayName).toBe('John Doe')
        })

        it('should handle missing parameters', () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(Object.keys(params).length).toBe(0)
        })

        it('should handle maxResults parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    issueMaxResults: 100,
                    userMaxResults: 50
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.issueMaxResults).toBe(100)
            expect(params.userMaxResults).toBe(50)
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
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: []
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle all issue action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'issueActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('listIssues')
            expect(actionNames).toContain('createIssue')
            expect(actionNames).toContain('getIssue')
            expect(actionNames).toContain('updateIssue')
            expect(actionNames).toContain('deleteIssue')
            expect(actionNames).toContain('assignIssue')
            expect(actionNames).toContain('transitionIssue')
        })

        it('should handle all comment action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'commentActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('listComments')
            expect(actionNames).toContain('createComment')
            expect(actionNames).toContain('getComment')
            expect(actionNames).toContain('updateComment')
            expect(actionNames).toContain('deleteComment')
        })

        it('should handle all user action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'userActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('searchUsers')
            expect(actionNames).toContain('getUser')
            expect(actionNames).toContain('createUser')
            expect(actionNames).toContain('updateUser')
            expect(actionNames).toContain('deleteUser')
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const { getCredentialData } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['listIssues']
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tools with all config', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['createIssue'],
                    projectKey: 'TEST'
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            tools.forEach((tool: any) => {
                expect(tool.username).toBe('test-user')
                expect(tool.accessToken).toBe('test-token')
                expect(tool.jiraHost).toBe('https://test.atlassian.net')
            })
        })

        it('should support multiple issue actions', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const nodeData: INodeData = {
                inputs: {
                    jiraHost: 'https://test.atlassian.net',
                    jiraType: 'issues',
                    issueActions: ['listIssues', 'createIssue', 'updateIssue']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle different Jira hosts', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockImplementation((param) => {
                if (param === 'username') return 'test-user'
                if (param === 'accessToken') return 'test-token'
                return null
            })

            const hosts = [
                'https://company.atlassian.net',
                'https://example.jira.com',
                'https://jira.example.com'
            ]

            for (const host of hosts) {
                const nodeData: INodeData = {
                    inputs: {
                        jiraHost: host,
                        jiraType: 'issues',
                        issueActions: ['listIssues']
                    },
                    credential: 'cred-id'
                } as any

                const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

                expect(Array.isArray(tools)).toBe(true)
                tools.forEach((tool: any) => {
                    expect(tool.jiraHost).toBe(host)
                })
            }
        })
    })
})
