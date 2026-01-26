/**
 * Retriever node builder
 *
 * Creates Retriever nodes for fetching documents
 * from vector databases / document stores.
 */

import { Position } from './types'

export interface RetrieverDocumentStore {
    documentStore: string
}

export interface RetrieverNodeOptions {
    documentStores: RetrieverDocumentStore[]
    query: string
    outputFormat?: 'text' | 'textWithMetadata'
    label?: string
}

/**
 * Creates a Retriever node definition.
 * Note: Requires a document store to be upserted in advance.
 */
export function createRetrieverNode(
    id: string,
    position: Position,
    options: RetrieverNodeOptions
): object {
    const {
        documentStores,
        query,
        outputFormat = 'text',
        label = 'Retriever'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'retrieverAgentflow',
            version: 1.0,
            type: 'Retriever',
            color: '#b8bedd',
            baseClasses: ['Retriever'],
            category: 'Agent Flows',
            inputs: {
                retrieverKnowledgeDocumentStores: documentStores,
                retrieverQuery: query,
                outputFormat
            },
            outputAnchors: [{ id: `${id}-output-retrieverAgentflow`, label: 'Retriever', name: 'retrieverAgentflow' }]
        }
    }
}
