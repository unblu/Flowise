import { z } from 'zod'
import { DynamicStructuredTool } from '../../tools/OpenAPIToolkit/core'
import { secureFetch } from '../../../src/httpSecurity'
import { TOOL_ARGS_PREFIX, formatToolError } from '../../../src/agents'

export interface UnbluAvailabilityRequestParameters {
    actions?: string[]
    apiSecret?: string
    baseUrl?: string
    defaultParams?: any
}

// Zod Schema for Get Agent Availability
const GetAgentAvailabilitySchema = z.object({
    userId: z.string().optional().describe('If specified, the availability will be returned for the specified user only'),
    locale: z
        .string()
        .optional()
        .describe(
            'The locale in form of a BCP 47 language tag (including the region if available) to check the availability for. If omitted, the service will check the availability of agents who did not filter the queue by language.'
        ),
    namedAreaSiteId: z
        .string()
        .optional()
        .describe(
            'The site ID (meta tag or domain) of the named area to check the availability for. If omitted, the service will check the availability of agents who did not filter the queue by named area.'
        ),
    ignoreAgentAvailabilityOverride: z
        .boolean()
        .optional()
        .describe(
            'If true, the configuration property "com.unblu.agentavailability.availabilityOverride" will be ignored when evaluating agent availability. Defaults to false.'
        )
})

// Base class for Unblu Availability tools
class BaseUnbluAvailabilityTool extends DynamicStructuredTool {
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
        params,
        queryParams
    }: {
        endpoint: string
        method?: string
        body?: any
        params?: any
        queryParams?: Record<string, string | boolean | undefined>
    }): Promise<string> {
        let url = `${this.unbluBaseUrl}/rest/v4/${endpoint}`

        // Add query parameters if provided
        if (queryParams && Object.keys(queryParams).length > 0) {
            const searchParams = new URLSearchParams()
            for (const [key, value] of Object.entries(queryParams)) {
                if (value !== undefined && value !== null && value !== '') {
                    searchParams.append(key, String(value))
                }
            }
            const queryString = searchParams.toString()
            if (queryString) {
                url += `?${queryString}`
            }
        }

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

// Get Agent Availability Tool
class GetAgentAvailabilityTool extends BaseUnbluAvailabilityTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'get_unblu_agent_availability',
            description:
                'Check the current availability state for agents in Unblu. Returns whether agents are AVAILABLE, BUSY, or UNAVAILABLE for inbound conversation requests. Can filter by specific user, locale, or named area.',
            schema: GetAgentAvailabilitySchema,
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

        try {
            // Build query parameters
            const queryParams: Record<string, string | boolean | undefined> = {}

            if (params.userId) {
                queryParams.userId = params.userId
            }
            if (params.locale) {
                queryParams.locale = params.locale
            }
            if (params.namedAreaSiteId) {
                queryParams.namedAreaSiteId = params.namedAreaSiteId
            }
            if (params.ignoreAgentAvailabilityOverride !== undefined) {
                queryParams.ignoreAgentAvailabilityOverride = params.ignoreAgentAvailabilityOverride
            }

            return await this.makeUnbluRequest({
                endpoint: 'availability/getAgentAvailability',
                method: 'GET',
                queryParams,
                params
            })
        } catch (error) {
            return formatToolError(`Error getting agent availability: ${error}`, params)
        }
    }
}

// Factory function to create tools based on selected actions
export const createUnbluAvailabilityTools = (args?: UnbluAvailabilityRequestParameters): DynamicStructuredTool[] => {
    const tools: DynamicStructuredTool[] = []
    const actions = args?.actions || []
    const apiSecret = args?.apiSecret || ''
    const baseUrl = args?.baseUrl || ''
    const defaultParams = args?.defaultParams || {}

    const toolConfig = { apiSecret, baseUrl, defaultParams }

    if (actions.includes('getAgentAvailability')) {
        tools.push(new GetAgentAvailabilityTool(toolConfig))
    }

    return tools
}
