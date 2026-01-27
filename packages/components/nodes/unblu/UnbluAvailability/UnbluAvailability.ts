import { convertMultiOptionsToStringArray, getCredentialData, getCredentialParam } from '../../../src/utils'
import { createUnbluAvailabilityTools } from './core'
import type { ICommonObject, INodeData, INodeParams } from '../../../src/Interface'
import { BaseUnbluToolNode } from '../BaseUnbluToolNode'

class UnbluAvailability_Tools extends BaseUnbluToolNode {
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
        this.label = 'Availability'
        this.name = 'unbluAvailability'
        this.version = 1.0
        this.type = 'UnbluAvailability'
        this.icon = 'unblu.svg'
        this.category = 'Spark Tools'
        this.description = 'Check agent availability status (AVAILABLE, BUSY, or UNAVAILABLE)'
        this.baseClasses = [this.type, 'Tool']
        this.credential = {
            label: 'Connect Credential',
            name: 'credential',
            type: 'credential',
            credentialNames: ['unbluApi']
        }
        this.inputs = [
            {
                label: 'Availability Actions',
                name: 'availabilityActions',
                type: 'multiOptions',
                options: [{ label: 'Get Agent Availability', name: 'getAgentAvailability' }]
            },
            // User ID - optional filter
            {
                label: 'User ID',
                name: 'userId',
                type: 'string',
                description: 'If specified, the availability will be returned for the specified user only',
                show: { availabilityActions: ['getAgentAvailability'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Locale - optional filter
            {
                label: 'Locale',
                name: 'locale',
                type: 'string',
                description:
                    'The locale in form of a BCP 47 language tag (e.g., "en-US", "de-CH") to check the availability for. If omitted, checks availability of agents who did not filter the queue by language.',
                placeholder: 'en-US',
                show: { availabilityActions: ['getAgentAvailability'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Named Area Site ID - optional filter
            {
                label: 'Named Area Site ID',
                name: 'namedAreaSiteId',
                type: 'string',
                description:
                    'The site ID (meta tag or domain) of the named area to check the availability for. If omitted, checks availability of agents who did not filter the queue by named area.',
                show: { availabilityActions: ['getAgentAvailability'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Ignore Override - optional
            {
                label: 'Ignore Availability Override',
                name: 'ignoreAgentAvailabilityOverride',
                type: 'boolean',
                description:
                    'If true, the configuration property "com.unblu.agentavailability.availabilityOverride" will be ignored when evaluating agent availability.',
                default: false,
                show: { availabilityActions: ['getAgentAvailability'] },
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

        const actions = convertMultiOptionsToStringArray(nodeData.inputs?.availabilityActions)
        const defaultParams = this.transformNodeInputsToToolArgs(nodeData)

        return createUnbluAvailabilityTools({
            actions,
            apiSecret,
            baseUrl,
            defaultParams
        })
    }

    transformNodeInputsToToolArgs(nodeData: INodeData): Record<string, any> {
        const defaultParams: Record<string, any> = {}

        if (nodeData.inputs?.userId) defaultParams.userId = nodeData.inputs.userId
        if (nodeData.inputs?.locale) defaultParams.locale = nodeData.inputs.locale
        if (nodeData.inputs?.namedAreaSiteId) defaultParams.namedAreaSiteId = nodeData.inputs.namedAreaSiteId
        if (nodeData.inputs?.ignoreAgentAvailabilityOverride !== undefined)
            defaultParams.ignoreAgentAvailabilityOverride = nodeData.inputs.ignoreAgentAvailabilityOverride

        return defaultParams
    }
}

module.exports = { nodeClass: UnbluAvailability_Tools }
