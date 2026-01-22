import { z } from 'zod'
import { DynamicStructuredTool } from '../../tools/OpenAPIToolkit/core'
import { secureFetch } from '../../../src/httpSecurity'
import { TOOL_ARGS_PREFIX, formatToolError } from '../../../src/agents'

export interface UnbluNamedAreaRequestParameters {
    actions?: string[]
    apiSecret?: string
    baseUrl?: string
    defaultParams?: any
}

// Zod Schemas for Unblu Named Area operations
const ReadNamedAreaSchema = z.object({
    namedAreaId: z.string().describe('ID of the named area to retrieve')
})

const SearchNamedAreasSchema = z.object({
    name: z.string().optional().describe('Filter by name (contains match)'),
    siteId: z.string().optional().describe('Filter by site ID (exact match)'),
    type: z.enum(['META_TAG', 'DOMAIN']).optional().describe('Filter by named area type (META_TAG or DOMAIN)'),
    limit: z.number().optional().default(50).describe('Maximum number of results to return'),
    offset: z.number().optional().default(0).describe('Pagination offset for results')
})

// Base class for Unblu Named Area tools
class BaseUnbluNamedAreaTool extends DynamicStructuredTool {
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

// Read Named Area Tool
class ReadNamedAreaTool extends BaseUnbluNamedAreaTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'read_unblu_named_area',
            description: 'Get details of a specific Unblu named area by its ID. Named areas define where conversations can originate from.',
            schema: ReadNamedAreaSchema,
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
        const namedAreaId = params.namedAreaId

        if (!namedAreaId) {
            return formatToolError('Error: Named Area ID is required', params)
        }

        try {
            return await this.makeUnbluRequest({
                endpoint: `namedareas/${namedAreaId}/read`,
                method: 'GET',
                params
            })
        } catch (error) {
            return formatToolError(`Error reading named area: ${error}`, params)
        }
    }
}

// Search Named Areas Tool
class SearchNamedAreasTool extends BaseUnbluNamedAreaTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'search_unblu_named_areas',
            description: 'Search for named areas in Unblu with optional filters. Named areas define where conversations can originate from (e.g., specific pages or domains).',
            schema: SearchNamedAreasSchema,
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
                $type: 'NamedAreaQuery',
                pageSize: params.limit || 50,
                offset: params.offset || 0
            }

            const searchFilters: any[] = []

            // Add name filter if provided (contains match)
            if (params.name) {
                searchFilters.push({
                    $type: 'NameNamedAreaSearchFilter',
                    field: 'NAME',
                    operator: 'CONTAINS',
                    value: params.name
                })
            }

            // Add site ID filter if provided (exact match)
            if (params.siteId) {
                searchFilters.push({
                    $type: 'SiteIdNamedAreaSearchFilter',
                    field: 'SITE_ID',
                    operator: 'EQUALS',
                    value: params.siteId
                })
            }

            // Add type filter if provided
            if (params.type) {
                searchFilters.push({
                    $type: 'TypeNamedAreaSearchFilter',
                    field: 'TYPE',
                    operator: 'EQUALS',
                    value: params.type
                })
            }

            if (searchFilters.length > 0) {
                body.searchFilters = searchFilters
            }

            return await this.makeUnbluRequest({
                endpoint: 'namedareas/search',
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error searching named areas: ${error}`, params)
        }
    }
}

// Factory function to create tools based on selected actions
export const createUnbluNamedAreaTools = (args?: UnbluNamedAreaRequestParameters): DynamicStructuredTool[] => {
    const tools: DynamicStructuredTool[] = []
    const actions = args?.actions || []
    const apiSecret = args?.apiSecret || ''
    const baseUrl = args?.baseUrl || ''
    const defaultParams = args?.defaultParams || {}

    const toolConfig = { apiSecret, baseUrl, defaultParams }

    if (actions.includes('readNamedArea')) {
        tools.push(new ReadNamedAreaTool(toolConfig))
    }

    if (actions.includes('searchNamedAreas')) {
        tools.push(new SearchNamedAreasTool(toolConfig))
    }

    return tools
}
