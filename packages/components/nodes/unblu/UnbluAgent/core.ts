import { z } from 'zod'
import { DynamicStructuredTool } from '../../tools/OpenAPIToolkit/core'
import { secureFetch } from '../../../src/httpSecurity'
import { TOOL_ARGS_PREFIX, formatToolError } from '../../../src/agents'

export interface UnbluAgentRequestParameters {
    actions?: string[]
    apiSecret?: string
    baseUrl?: string
    defaultParams?: any
}

// Zod Schemas for Unblu User/Agent operations
const GetUserSchema = z.object({
    userId: z.string().describe('ID of the user/agent to retrieve')
})

const GetUserByUsernameSchema = z.object({
    username: z.string().describe('Username of the agent')
})

const ListUsersSchema = z.object({
    maxResults: z.number().optional().default(50).describe('Maximum number of users to return'),
    teamId: z.string().optional().describe('Filter users by team ID')
})

// Base class for Unblu Agent tools
class BaseUnbluAgentTool extends DynamicStructuredTool {
    protected apiSecret: string = ''
    protected unbluBaseUrl: string = ''

    constructor(args: any) {
        super(args)
        this.apiSecret = args.apiSecret ?? ''
        this.unbluBaseUrl = args.unbluBaseUrl ?? ''
    }

    async makeUnbluRequest({
        endpoint,
        method = 'GET',
        body,
        params
    }: {
        endpoint: string
        method?: string
        body?: any
        params?: any
    }): Promise<string> {
        const url = `${this.unbluBaseUrl}/rest/v4/${endpoint}`

        const response = await secureFetch(url, {
            method,
            headers: {
                Authorization: `Bearer ${this.apiSecret}`,
                'Content-Type': 'application/json',
                Accept: 'application/json'
            },
            body: body ? JSON.stringify(body) : undefined
        })

        if (!response.ok) {
            const errorText = await response.text()
            throw new Error(`Unblu API Error ${response.status}: ${response.statusText} - ${errorText}`)
        }

        const data = await response.text()
        return data + TOOL_ARGS_PREFIX + JSON.stringify(params)
    }
}

// Get User Tool
class GetUserTool extends BaseUnbluAgentTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'get_unblu_user',
            description: 'Get details of a specific Unblu user/agent by their ID.',
            schema: GetUserSchema,
            baseUrl: '',
            method: 'GET',
            headers: {},
            apiSecret: args.apiSecret,
            unbluBaseUrl: args.baseUrl
        })
        this.defaultParams = args.defaultParams || {}
    }

    async _call(arg: any): Promise<string> {
        const params = { ...this.defaultParams, ...arg }
        const userId = params.userId

        if (!userId) {
            return formatToolError('Error: User ID is required', params)
        }

        try {
            return await this.makeUnbluRequest({
                endpoint: `users/${userId}/read`,
                method: 'GET',
                params
            })
        } catch (error) {
            return formatToolError(`Error getting user: ${error}`, params)
        }
    }
}

// Get User by Username Tool
class GetUserByUsernameTool extends BaseUnbluAgentTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'get_unblu_user_by_username',
            description: 'Get details of a specific Unblu user/agent by their username.',
            schema: GetUserByUsernameSchema,
            baseUrl: '',
            method: 'GET',
            headers: {},
            apiSecret: args.apiSecret,
            unbluBaseUrl: args.baseUrl
        })
        this.defaultParams = args.defaultParams || {}
    }

    async _call(arg: any): Promise<string> {
        const params = { ...this.defaultParams, ...arg }
        const username = params.username

        if (!username) {
            return formatToolError('Error: Username is required', params)
        }

        try {
            return await this.makeUnbluRequest({
                endpoint: `users/getByUsername?username=${encodeURIComponent(username)}`,
                method: 'GET',
                params
            })
        } catch (error) {
            return formatToolError(`Error getting user by username: ${error}`, params)
        }
    }
}

// List Users Tool
class ListUsersTool extends BaseUnbluAgentTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'list_unblu_users',
            description: 'List users/agents from Unblu with optional team filter.',
            schema: ListUsersSchema,
            baseUrl: '',
            method: 'POST',
            headers: {},
            apiSecret: args.apiSecret,
            unbluBaseUrl: args.baseUrl
        })
        this.defaultParams = args.defaultParams || {}
    }

    async _call(arg: any): Promise<string> {
        const params = { ...this.defaultParams, ...arg }
        try {
            const body: any = {
                $type: 'UserQuery',
                pageSize: params.maxResults || 50
            }

            if (params.teamId) {
                body.searchFilters = [
                    {
                        $type: 'TeamIdUserSearchFilter',
                        field: 'TEAM_ID',
                        operator: 'EQUALS',
                        value: params.teamId
                    }
                ]
            }

            return await this.makeUnbluRequest({
                endpoint: 'users/search',
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error listing users: ${error}`, params)
        }
    }
}

// Factory function to create tools based on selected actions
export const createUnbluAgentTools = (args?: UnbluAgentRequestParameters): DynamicStructuredTool[] => {
    const tools: DynamicStructuredTool[] = []
    const actions = args?.actions || []
    const apiSecret = args?.apiSecret || ''
    const baseUrl = args?.baseUrl || ''
    const defaultParams = args?.defaultParams || {}

    const toolConfig = { apiSecret, baseUrl, defaultParams }

    if (actions.includes('getUser')) {
        tools.push(new GetUserTool(toolConfig))
    }

    if (actions.includes('getUserByUsername')) {
        tools.push(new GetUserByUsernameTool(toolConfig))
    }

    if (actions.includes('listUsers')) {
        tools.push(new ListUsersTool(toolConfig))
    }

    return tools
}
