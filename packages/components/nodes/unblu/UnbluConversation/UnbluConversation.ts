import { convertMultiOptionsToStringArray, getCredentialData, getCredentialParam } from '../../../src/utils'
import { createUnbluConversationTools } from './core'
import type { ICommonObject, INodeData, INodeParams } from '../../../src/Interface'
import { BaseUnbluToolNode } from '../BaseUnbluToolNode'

class UnbluConversation_Tools extends BaseUnbluToolNode {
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
        this.label = 'Conversation'
        this.name = 'unbluConversation'
        this.version = 1.0
        this.type = 'UnbluConversation'
        this.icon = 'unblu.svg'
        this.category = 'Spark Tools'
        this.description = 'Perform conversation operations like create, get, end, and manage participants'
        this.baseClasses = [this.type, 'Tool']
        this.credential = {
            label: 'Connect Credential',
            name: 'credential',
            type: 'credential',
            credentialNames: ['unbluApi']
        }
        this.inputs = [
            {
                label: 'Conversation Actions',
                name: 'conversationActions',
                type: 'multiOptions',
                options: [
                    { label: 'Create Conversation', name: 'createConversation' },
                    { label: 'Get Conversation', name: 'getConversation' },
                    { label: 'List Conversations', name: 'listConversations' },
                    { label: 'End Conversation', name: 'endConversation' },
                    { label: 'Add Participant', name: 'addParticipant' },
                    { label: 'Set Assigned Agent', name: 'setAssignedAgent' },
                    { label: 'Set Topic', name: 'setTopic' },
                    { label: 'Send Bot Message', name: 'sendBotMessage' },
                    { label: 'Set Recipient', name: 'setRecipient' },
                    { label: 'Update Metadata', name: 'updateMetadata' },
                    { label: 'Update Configuration', name: 'updateConfiguration' }
                ]
            },
            // Conversation ID - used by multiple actions
            {
                label: 'Conversation ID',
                name: 'conversationId',
                type: 'string',
                description: 'ID of the conversation',
                show: {
                    conversationActions: [
                        'getConversation',
                        'endConversation',
                        'addParticipant',
                        'setAssignedAgent',
                        'setTopic',
                        'sendBotMessage',
                        'setRecipient',
                        'updateMetadata',
                        'updateConfiguration'
                    ]
                },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Create Conversation Parameters
            {
                label: 'Conversation Template ID',
                name: 'conversationTemplateId',
                type: 'string',
                description: 'ID of the conversation template to use',
                show: { conversationActions: ['createConversation'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            {
                label: 'Initial Engagement Type',
                name: 'initialEngagementType',
                type: 'options',
                options: [
                    { label: 'Chat Request', name: 'CHAT_REQUEST' },
                    { label: 'Scheduled Conversation', name: 'SCHEDULED_CONVERSATION' },
                    { label: 'Headless Browser Request', name: 'HEADLESS_BROWSER_REQUEST' },
                    { label: 'Headless PIN', name: 'HEADLESS_PIN' }
                ],
                default: 'CHAT_REQUEST',
                show: { conversationActions: ['createConversation'] },
                additionalParams: true,
                optional: true
            },
            {
                label: 'Visitor Data',
                name: 'visitorData',
                type: 'string',
                description: 'Custom visitor data to attach to the conversation',
                show: { conversationActions: ['createConversation'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Get Conversation Parameters
            {
                label: 'Expand Fields',
                name: 'expand',
                type: 'multiOptions',
                description:
                    'Fields to expand in the response. Use "metadata" or "configuration" to get $_version needed for updates.',
                options: [
                    { label: 'Metadata', name: 'metadata' },
                    { label: 'Configuration', name: 'configuration' },
                    { label: 'Text', name: 'text' }
                ],
                show: { conversationActions: ['getConversation'] },
                additionalParams: true,
                optional: true
            },
            // List Conversations Parameters
            {
                label: 'Max Results',
                name: 'maxResults',
                type: 'number',
                description: 'Maximum number of conversations to return',
                default: 50,
                show: { conversationActions: ['listConversations'] },
                additionalParams: true,
                optional: true
            },
            {
                label: 'Conversation State Filter',
                name: 'stateFilter',
                type: 'options',
                options: [
                    { label: 'All', name: '' },
                    { label: 'Queued', name: 'QUEUED' },
                    { label: 'Active', name: 'ACTIVE' },
                    { label: 'Onboarding', name: 'ONBOARDING' },
                    { label: 'Ended', name: 'ENDED' }
                ],
                default: '',
                show: { conversationActions: ['listConversations'] },
                additionalParams: true,
                optional: true
            },
            // Add Participant Parameters
            {
                label: 'Person ID',
                name: 'personId',
                type: 'string',
                description: 'Person ID of the agent to add or assign',
                show: { conversationActions: ['addParticipant', 'setAssignedAgent'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            {
                label: 'Hidden',
                name: 'hidden',
                type: 'boolean',
                description: 'Whether the participant should be hidden',
                default: false,
                show: { conversationActions: ['addParticipant'] },
                additionalParams: true,
                optional: true
            },
            // Set Topic Parameters
            {
                label: 'Topic',
                name: 'topic',
                type: 'string',
                description: 'Topic/subject for the conversation',
                show: { conversationActions: ['setTopic'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Send Bot Message Parameters
            {
                label: 'Bot Person ID',
                name: 'senderPersonId',
                type: 'string',
                description: 'Person ID of the bot sending the message',
                show: { conversationActions: ['sendBotMessage'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            {
                label: 'Message Text',
                name: 'messageText',
                type: 'string',
                description: 'Text message to send',
                rows: 4,
                show: { conversationActions: ['sendBotMessage'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Set Recipient Parameters
            {
                label: 'Recipient Type',
                name: 'recipientType',
                type: 'options',
                description: 'Type of recipient to set for the conversation',
                options: [
                    { label: 'Person', name: 'PERSON' },
                    { label: 'Team', name: 'TEAM' },
                    { label: 'Named Area', name: 'NAMED_AREA' },
                    { label: 'Account', name: 'ACCOUNT' }
                ],
                default: 'PERSON',
                show: { conversationActions: ['setRecipient'] },
                additionalParams: true,
                optional: true
            },
            {
                label: 'Recipient ID',
                name: 'recipientId',
                type: 'string',
                description: 'ID of the recipient entity (person, team, named area, or account)',
                show: { conversationActions: ['setRecipient'] },
                additionalParams: true,
                optional: true,
                acceptVariable: true
            },
            // Update Metadata Parameters
            {
                label: 'Metadata',
                name: 'metadata',
                type: 'json',
                description:
                    'JSON object with metadata key-value pairs to update. Must include $_version from a prior read with expand=metadata. Example: {"$_version": "abc123", "customKey": "customValue"}',
                show: { conversationActions: ['updateMetadata'] },
                additionalParams: true,
                optional: true
            },
            // Update Configuration Parameters
            {
                label: 'Configuration',
                name: 'configuration',
                type: 'json',
                description:
                    'JSON object with configuration key-value pairs to update. Must include $_version from a prior read with expand=configuration. Example: {"$_version": "abc123", "com.unblu.conversation.feature.callEnabled": "true"}',
                show: { conversationActions: ['updateConfiguration'] },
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

        const actions = convertMultiOptionsToStringArray(nodeData.inputs?.conversationActions)
        const defaultParams = this.transformNodeInputsToToolArgs(nodeData)

        return createUnbluConversationTools({
            actions,
            apiSecret,
            baseUrl,
            defaultParams
        })
    }

    transformNodeInputsToToolArgs(nodeData: INodeData): Record<string, any> {
        const inputs = nodeData.inputs ?? {}
        const defaultParams: Record<string, any> = {}

        // Simple string/number/object fields that copy directly if present
        const directFields = [
            'conversationId',
            'conversationTemplateId',
            'initialEngagementType',
            'visitorData',
            'maxResults',
            'stateFilter',
            'personId',
            'topic',
            'senderPersonId',
            'messageText',
            'recipientType',
            'recipientId',
            'metadata',
            'configuration'
        ]

        for (const field of directFields) {
            if (inputs[field] !== undefined && inputs[field] !== '') {
                defaultParams[field] = inputs[field]
            }
        }

        // Special handling for fields that need transformation
        if (inputs.expand) {
            defaultParams.expand = convertMultiOptionsToStringArray(inputs.expand)
        }
        if (inputs.hidden !== undefined) {
            defaultParams.hidden = inputs.hidden
        }

        return defaultParams
    }
}

module.exports = { nodeClass: UnbluConversation_Tools }
