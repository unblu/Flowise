/**
 * HTTP node builder
 *
 * Creates HTTP nodes for making REST API calls
 * with configurable method, headers, body, and authentication.
 */

import { Position } from './types'

export interface HTTPNodeOptions {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
    url: string
    headers?: Array<{ key: string; value: string }>
    queryParams?: Array<{ key: string; value: string }>
    bodyType?: 'json' | 'raw' | 'formData' | 'xWwwFormUrlencoded'
    body?: string | Array<{ key: string; value: string }>
    responseType?: 'json' | 'text' | 'arraybuffer' | 'base64'
    label?: string
}

/**
 * Creates an HTTP node definition.
 */
export function createHTTPNode(
    id: string,
    position: Position,
    options: HTTPNodeOptions
): object {
    const {
        method = 'GET',
        url,
        headers,
        queryParams,
        bodyType,
        body,
        responseType = 'json',
        label = 'HTTP'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'httpAgentflow',
            version: 1.1,
            type: 'HTTP',
            color: '#FF7F7F',
            baseClasses: ['HTTP'],
            category: 'Agent Flows',
            inputs: {
                method,
                url,
                ...(headers && { headers }),
                ...(queryParams && { queryParams }),
                ...(bodyType && { bodyType }),
                ...(body && { body }),
                responseType
            },
            outputAnchors: [{ id: `${id}-output-httpAgentflow`, label: 'HTTP', name: 'httpAgentflow' }]
        }
    }
}
