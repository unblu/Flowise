import { convertMultiOptionsToStringArray, getCredentialData, getCredentialParam } from '../../../src/utils'
import { createUnbluNamedAreaTools } from './core'
import type { ICommonObject, INodeData, INodeParams } from '../../../src/Interface'
import { BaseUnbluToolNode } from '../BaseUnbluToolNode'

class UnbluNamedArea_Tools extends BaseUnbluToolNode {
    label: string
    name: string
    version: number
    type: string
    icon: string
    category: string
    description: string
    baseClasses: string[]
    credential: INodeParams
    inputs: INodeParams[]

    constructor() {
        super()
        this.label = 'Named Area'
        this.name = 'unbluNamedArea'
        this.version = 1.0
        this.type = 'UnbluNamedArea'
        this.icon = 'unblu.svg'
        this.category = 'Spark Tools'
        this.description = 'Read and search named areas. Named areas define where conversations can originate from.'
        this.baseClasses = [this.type, 'Tool']
        this.credential = {
            label: 'Connect Credential',
            name: 'credential',
            type: 'credential',
            credentialNames: ['unbluApi']
        }
        this.inputs = [
            {
                label: 'Named Area Actions',
                name: 'namedAreaActions',
                type: 'multiOptions',
                options: [
                    { label: 'Read Named Area', name: 'readNamedArea' },
                    { label: 'Search Named Areas', name: 'searchNamedAreas' }
                ]
            },
            // Named Area ID - used by readNamedArea
            {
                label: 'Named Area ID',
                name: 'namedAreaId',
                type: 'string',
                description: 'ID of the named area to retrieve',
                show: { namedAreaActions: ['readNamedArea'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Search Parameters
            {
                label: 'Name Filter',
                name: 'name',
                type: 'string',
                description: 'Filter named areas by name (contains match)',
                show: { namedAreaActions: ['searchNamedAreas'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            {
                label: 'Site ID',
                name: 'siteId',
                type: 'string',
                description: 'Filter named areas by site ID (exact match)',
                show: { namedAreaActions: ['searchNamedAreas'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            {
                label: 'Type',
                name: 'type',
                type: 'options',
                description: 'Filter named areas by type',
                options: [
                    { label: 'All Types', name: '' },
                    { label: 'Meta Tag', name: 'META_TAG' },
                    { label: 'Domain', name: 'DOMAIN' }
                ],
                default: '',
                show: { namedAreaActions: ['searchNamedAreas'] },
                additionalParams: true,
                optional: true
            },
            {
                label: 'Limit',
                name: 'limit',
                type: 'number',
                description: 'Maximum number of results to return',
                default: 50,
                show: { namedAreaActions: ['searchNamedAreas'] },
                additionalParams: true,
                optional: true
            },
            {
                label: 'Offset',
                name: 'offset',
                type: 'number',
                description: 'Pagination offset for results',
                default: 0,
                show: { namedAreaActions: ['searchNamedAreas'] },
                additionalParams: true,
                optional: true
            }
        ]
    }

    async init(nodeData: INodeData, _: string, options: ICommonObject): Promise<any> {
        const credentialData = await getCredentialData(nodeData.credential ?? '', options)
        const apiSecret = getCredentialParam('unbluApiSecret', credentialData, nodeData)
        const baseUrl = getCredentialParam('unbluBaseUrl', credentialData, nodeData)

        if (!apiSecret) {
            throw new Error('No API secret found in credential')
        }
        if (!baseUrl) {
            throw new Error('No base URL found in credential')
        }

        const actions = convertMultiOptionsToStringArray(nodeData.inputs?.namedAreaActions)
        const defaultParams = this.transformNodeInputsToToolArgs(nodeData)

        return createUnbluNamedAreaTools({
            actions,
            apiSecret,
            baseUrl,
            defaultParams
        })
    }

    transformNodeInputsToToolArgs(nodeData: INodeData): Record<string, any> {
        const defaultParams: Record<string, any> = {}

        if (nodeData.inputs?.namedAreaId) defaultParams.namedAreaId = nodeData.inputs.namedAreaId
        if (nodeData.inputs?.name) defaultParams.name = nodeData.inputs.name
        if (nodeData.inputs?.siteId) defaultParams.siteId = nodeData.inputs.siteId
        if (nodeData.inputs?.type) defaultParams.type = nodeData.inputs.type
        if (nodeData.inputs?.limit) defaultParams.limit = nodeData.inputs.limit
        if (nodeData.inputs?.offset) defaultParams.offset = nodeData.inputs.offset

        return defaultParams
    }
}

module.exports = { nodeClass: UnbluNamedArea_Tools }
