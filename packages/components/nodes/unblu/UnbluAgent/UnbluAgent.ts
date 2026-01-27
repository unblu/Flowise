import { convertMultiOptionsToStringArray, getCredentialData, getCredentialParam } from '../../../src/utils'
import { createUnbluAgentTools } from './core'
import type { ICommonObject, INodeData, INodeParams } from '../../../src/Interface'
import { BaseUnbluToolNode } from '../BaseUnbluToolNode'

class UnbluAgent_Tools extends BaseUnbluToolNode {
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
        this.label = 'Agent'
        this.name = 'unbluAgent'
        this.version = 1.0
        this.type = 'UnbluAgent'
        this.icon = 'unblu.svg'
        this.category = 'Spark Tools'
        this.description = 'Check agent availability and manage agent operations'
        this.baseClasses = [this.type, 'Tool']
        this.credential = {
            label: 'Connect Credential',
            name: 'credential',
            type: 'credential',
            credentialNames: ['unbluApi']
        }
        this.inputs = [
            {
                label: 'Agent Actions',
                name: 'agentActions',
                type: 'multiOptions',
                options: [
                    { label: 'Get User', name: 'getUser' },
                    { label: 'List Users', name: 'listUsers' },
                    { label: 'Get User by Username', name: 'getUserByUsername' },
                    { label: 'Add Person Labels', name: 'addPersonLabels' }
                ]
            },
            // User ID - used by getUser
            {
                label: 'User ID',
                name: 'userId',
                type: 'string',
                description: 'ID of the user/agent',
                show: { agentActions: ['getUser'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Username - used by getUserByUsername
            {
                label: 'Username',
                name: 'username',
                type: 'string',
                description: 'Username of the agent',
                show: { agentActions: ['getUserByUsername'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // List Users Parameters
            {
                label: 'Max Results',
                name: 'maxResults',
                type: 'number',
                description: 'Maximum number of users to return',
                default: 50,
                show: { agentActions: ['listUsers'] },
                additionalParams: true,
                optional: true
            },
            {
                label: 'Team ID',
                name: 'teamId',
                type: 'string',
                description: 'Filter users by team ID',
                show: { agentActions: ['listUsers'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Add Person Labels Parameters
            {
                label: 'Person ID',
                name: 'personId',
                type: 'string',
                description: 'ID of the person to add labels to',
                show: { agentActions: ['addPersonLabels'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            {
                label: 'Label IDs',
                name: 'labelIds',
                type: 'string',
                description: 'Comma-separated list of label IDs to add to the person',
                show: { agentActions: ['addPersonLabels'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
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

        const actions = convertMultiOptionsToStringArray(nodeData.inputs?.agentActions)
        const defaultParams = this.transformNodeInputsToToolArgs(nodeData)

        return createUnbluAgentTools({
            actions,
            apiSecret,
            baseUrl,
            defaultParams
        })
    }

    transformNodeInputsToToolArgs(nodeData: INodeData): Record<string, any> {
        const defaultParams: Record<string, any> = {}

        if (nodeData.inputs?.userId) defaultParams.userId = nodeData.inputs.userId
        if (nodeData.inputs?.username) defaultParams.username = nodeData.inputs.username
        if (nodeData.inputs?.maxResults) defaultParams.maxResults = nodeData.inputs.maxResults
        if (nodeData.inputs?.teamId) defaultParams.teamId = nodeData.inputs.teamId
        if (nodeData.inputs?.personId) defaultParams.personId = nodeData.inputs.personId
        if (nodeData.inputs?.labelIds) defaultParams.labelIds = nodeData.inputs.labelIds

        return defaultParams
    }
}

module.exports = { nodeClass: UnbluAgent_Tools }
