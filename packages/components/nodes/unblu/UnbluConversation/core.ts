import { z } from 'zod'
import { DynamicStructuredTool } from '../../tools/OpenAPIToolkit/core'
import { secureFetch } from '../../../src/httpSecurity'
import { TOOL_ARGS_PREFIX, formatToolError } from '../../../src/agents'

export interface UnbluRequestParameters {
    actions?: string[]
    apiSecret?: string
    baseUrl?: string
    defaultParams?: any
}

// Zod Schemas for Unblu Conversation operations
const CreateConversationSchema = z.object({
    conversationTemplateId: z.string().optional().describe('ID of the conversation template to use'),
    initialEngagementType: z
        .enum(['CHAT_REQUEST', 'SCHEDULED_CONVERSATION', 'HEADLESS_BROWSER_REQUEST', 'HEADLESS_PIN'])
        .optional()
        .default('CHAT_REQUEST')
        .describe('Type of engagement to create'),
    visitorData: z.string().optional().describe('Custom visitor data to attach to the conversation')
})

const GetConversationSchema = z.object({
    conversationId: z.string().describe('ID of the conversation to retrieve'),
    expand: z
        .array(z.enum(['metadata', 'configuration', 'text']))
        .optional()
        .describe(
            'Optional array of fields to expand in the response. Use ["metadata"] to get $_version for updateMetadata, or ["configuration"] for updateConfiguration.'
        )
})

const ListConversationsSchema = z.object({
    maxResults: z.number().optional().default(50).describe('Maximum number of conversations to return'),
    stateFilter: z
        .enum(['', 'QUEUED', 'ACTIVE', 'ONBOARDING', 'ENDED'])
        .optional()
        .describe('Filter conversations by state')
})

const EndConversationSchema = z.object({
    conversationId: z.string().describe('ID of the conversation to end')
})

const AddParticipantSchema = z.object({
    conversationId: z.string().describe('ID of the conversation'),
    personId: z.string().describe('Person ID of the agent to add'),
    hidden: z.boolean().optional().default(false).describe('Whether the participant should be hidden')
})

const SetAssignedAgentSchema = z.object({
    conversationId: z.string().describe('ID of the conversation'),
    personId: z.string().describe('Person ID of the agent to assign')
})

const SetTopicSchema = z.object({
    conversationId: z.string().describe('ID of the conversation'),
    topic: z.string().describe('Topic/subject for the conversation')
})

const SendBotMessageSchema = z.object({
    conversationId: z.string().describe('ID of the conversation'),
    senderPersonId: z.string().describe('Person ID of the bot sending the message'),
    text: z.string().describe('Message text to send')
})

const SetRecipientSchema = z.object({
    conversationId: z.string().describe('ID of the conversation'),
    recipientType: z
        .enum(['PERSON', 'TEAM', 'NAMED_AREA', 'ACCOUNT'])
        .describe('Type of recipient to set (PERSON, TEAM, NAMED_AREA, or ACCOUNT)'),
    recipientId: z.string().describe('ID of the recipient entity (person, team, named area, or account)')
})

const UpdateMetadataSchema = z.object({
    conversationId: z.string().describe('ID of the conversation'),
    metadata: z
        .record(z.string())
        .describe(
            'JSON object with metadata key-value pairs. Must include $_version from a prior read with expand=metadata. Example: {"$_version": "abc123", "customKey": "customValue"}'
        )
})

const UpdateConfigurationSchema = z.object({
    conversationId: z.string().describe('ID of the conversation'),
    configuration: z
        .record(z.string())
        .describe(
            'JSON object with configuration key-value pairs. Must include $_version from a prior read with expand=configuration. Example: {"$_version": "abc123", "com.unblu.conversation.feature.callEnabled": "true"}'
        )
})

// Helper to parse and validate versioned JSON objects (metadata/configuration)
type ParseResult = { success: true; data: Record<string, any> } | { success: false; error: string }

function parseVersionedObject(value: any, fieldName: string): ParseResult {
    let parsed = value
    if (typeof value === 'string') {
        try {
            parsed = JSON.parse(value)
        } catch {
            return { success: false, error: `${fieldName} must be a valid JSON object` }
        }
    }
    if (!parsed) {
        return { success: false, error: `${fieldName} object is required` }
    }
    if (!parsed.$_version) {
        return { success: false, error: `${fieldName} must include $_version from a prior read with expand=${fieldName.toLowerCase()}` }
    }
    return { success: true, data: parsed }
}

// Base class for Unblu tools
class BaseUnbluTool extends DynamicStructuredTool {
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

// Create Conversation Tool
class CreateConversationTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'create_unblu_conversation',
            description: 'Create a new conversation in Unblu. Returns the created conversation with its ID.',
            schema: CreateConversationSchema,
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
                $_type: 'ConversationCreationData'
            }
            if (params.conversationTemplateId) {
                body.conversationTemplateId = params.conversationTemplateId
            }
            if (params.initialEngagementType) {
                body.initialEngagementType = params.initialEngagementType
            }
            if (params.visitorData) {
                body.visitorData = params.visitorData
            }

            return await this.makeUnbluRequest({
                endpoint: 'conversations/create',
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error creating conversation: ${error}`, params)
        }
    }
}

// Get Conversation Tool
class GetConversationTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'get_unblu_conversation',
            description:
                'Get details of a specific Unblu conversation by its ID. Use expand parameter to include metadata or configuration with their $_version for updates.',
            schema: GetConversationSchema,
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
        const conversationId = params.conversationId

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }

        try {
            // Build endpoint with optional expand query parameter
            let endpoint = `conversations/${conversationId}/read`
            if (params.expand && Array.isArray(params.expand) && params.expand.length > 0) {
                const expandQuery = params.expand.join(',')
                endpoint += `?expand=${encodeURIComponent(expandQuery)}`
            }

            return await this.makeUnbluRequest({
                endpoint,
                method: 'GET',
                params
            })
        } catch (error) {
            return formatToolError(`Error getting conversation: ${error}`, params)
        }
    }
}

// List Conversations Tool
class ListConversationsTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'list_unblu_conversations',
            description: 'List conversations from Unblu with optional state filter.',
            schema: ListConversationsSchema,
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
                $_type: 'ConversationQuery',
                pageSize: params.maxResults || 50
            }

            if (params.stateFilter) {
                body.searchFilters = [
                    {
                        $_type: 'StateConversationSearchFilter',
                        field: 'STATE',
                        operator: {
                            $_type: 'EqualsConversationStateOperator',
                            type: 'EQUALS',
                            value: params.stateFilter
                        }
                    }
                ]
            }

            return await this.makeUnbluRequest({
                endpoint: 'conversations/search',
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error listing conversations: ${error}`, params)
        }
    }
}

// End Conversation Tool
class EndConversationTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'end_unblu_conversation',
            description: 'End an active Unblu conversation.',
            schema: EndConversationSchema,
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
        const conversationId = params.conversationId

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }

        try {
            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/end`,
                method: 'POST',
                body: {},
                params
            })
        } catch (error) {
            return formatToolError(`Error ending conversation: ${error}`, params)
        }
    }
}

// Add Participant Tool
class AddParticipantTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'add_unblu_participant',
            description: 'Add a participant (agent) to an Unblu conversation.',
            schema: AddParticipantSchema,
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
        const conversationId = params.conversationId
        const personId = params.personId

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }
        if (!personId) {
            return formatToolError('Error: Person ID is required', params)
        }

        try {
            const body = {
                personId: personId,
                hidden: params.hidden || false
            }

            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/addParticipant`,
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error adding participant: ${error}`, params)
        }
    }
}

// Set Assigned Agent Tool
class SetAssignedAgentTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'set_unblu_assigned_agent',
            description: 'Set the assigned agent for an Unblu conversation.',
            schema: SetAssignedAgentSchema,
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
        const conversationId = params.conversationId
        const personId = params.personId

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }
        if (!personId) {
            return formatToolError('Error: Person ID is required', params)
        }

        try {
            const body = {
                personId: personId
            }

            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/setAssigneePerson`,
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error setting assigned agent: ${error}`, params)
        }
    }
}

// Set Topic Tool
class SetTopicTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'set_unblu_topic',
            description: 'Set the topic/subject for an Unblu conversation.',
            schema: SetTopicSchema,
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
        const conversationId = params.conversationId
        const topic = params.topic

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }
        if (!topic) {
            return formatToolError('Error: Topic is required', params)
        }

        try {
            const body = {
                topic: topic
            }

            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/setTopic`,
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error setting topic: ${error}`, params)
        }
    }
}

// Send Bot Message Tool
class SendBotMessageTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'send_unblu_bot_message',
            description: 'Send a text message from a bot in an Unblu conversation.',
            schema: SendBotMessageSchema,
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
        const conversationId = params.conversationId
        const senderPersonId = params.senderPersonId
        const text = params.text || params.messageText

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }
        if (!senderPersonId) {
            return formatToolError('Error: Sender Person ID is required', params)
        }
        if (!text) {
            return formatToolError('Error: Message text is required', params)
        }

        try {
            const body = {
                $_type: 'BotPostMessage',
                conversationId: conversationId,
                senderPersonId: senderPersonId,
                messageData: {
                    $_type: 'TextPostMessageData',
                    type: 'TEXT',
                    text: text,
                    textType: 'SIMPLE_TEXT'
                }
            }

            return await this.makeUnbluRequest({
                endpoint: 'bots/sendBotMessage',
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error sending bot message: ${error}`, params)
        }
    }
}

// Set Recipient Tool
class SetRecipientTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'set_unblu_recipient',
            description:
                'Set the recipient for an Unblu conversation. The recipient can be a person, team, named area, or account.',
            schema: SetRecipientSchema,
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
        const conversationId = params.conversationId
        const recipientType = params.recipientType
        const recipientId = params.recipientId

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }
        if (!recipientType) {
            return formatToolError('Error: Recipient type is required', params)
        }
        if (!recipientId) {
            return formatToolError('Error: Recipient ID is required', params)
        }

        try {
            // Map recipient type to the appropriate $type for the API
            const typeMap: Record<string, string> = {
                PERSON: 'PersonData',
                TEAM: 'TeamData',
                NAMED_AREA: 'NamedAreaData',
                ACCOUNT: 'AccountData'
            }

            const body = {
                $_type: typeMap[recipientType],
                id: recipientId
            }

            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/setRecipient`,
                method: 'POST',
                body,
                params
            })
        } catch (error) {
            return formatToolError(`Error setting recipient: ${error}`, params)
        }
    }
}

// Update Metadata Tool
class UpdateMetadataTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'update_unblu_conversation_metadata',
            description:
                'Update the metadata for an Unblu conversation. Metadata is a key-value map for storing custom data. Requires $_version from a prior read with expand=metadata for optimistic locking.',
            schema: UpdateMetadataSchema,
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
        const { conversationId } = params

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }

        const parseResult = parseVersionedObject(params.metadata, 'Metadata')
        if (!parseResult.success) {
            return formatToolError(`Error: ${parseResult.error}`, params)
        }

        try {
            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/updateMetadata`,
                method: 'POST',
                body: parseResult.data,
                params
            })
        } catch (error) {
            return formatToolError(`Error updating metadata: ${error}`, params)
        }
    }
}

// Update Configuration Tool
class UpdateConfigurationTool extends BaseUnbluTool {
    defaultParams: any

    constructor(args: any) {
        super({
            name: 'update_unblu_conversation_configuration',
            description:
                'Update the configuration for an Unblu conversation. Configuration controls conversation features like callEnabled, textChatEnabled, etc. Requires $_version from a prior read with expand=configuration for optimistic locking.',
            schema: UpdateConfigurationSchema,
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
        const { conversationId } = params

        if (!conversationId) {
            return formatToolError('Error: Conversation ID is required', params)
        }

        const parseResult = parseVersionedObject(params.configuration, 'Configuration')
        if (!parseResult.success) {
            return formatToolError(`Error: ${parseResult.error}`, params)
        }

        try {
            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/updateConfiguration`,
                method: 'POST',
                body: parseResult.data,
                params
            })
        } catch (error) {
            return formatToolError(`Error updating configuration: ${error}`, params)
        }
    }
}

// Action to Tool class mapping
const ACTION_TOOL_MAP: Record<string, new (config: any) => DynamicStructuredTool> = {
    createConversation: CreateConversationTool,
    getConversation: GetConversationTool,
    listConversations: ListConversationsTool,
    endConversation: EndConversationTool,
    addParticipant: AddParticipantTool,
    setAssignedAgent: SetAssignedAgentTool,
    setTopic: SetTopicTool,
    sendBotMessage: SendBotMessageTool,
    setRecipient: SetRecipientTool,
    updateMetadata: UpdateMetadataTool,
    updateConfiguration: UpdateConfigurationTool
}

// Factory function to create tools based on selected actions
export function createUnbluConversationTools(args?: UnbluRequestParameters): DynamicStructuredTool[] {
    const actions = args?.actions ?? []
    const toolConfig = {
        apiSecret: args?.apiSecret ?? '',
        baseUrl: args?.baseUrl ?? '',
        defaultParams: args?.defaultParams ?? {}
    }

    return actions
        .filter((action) => action in ACTION_TOOL_MAP)
        .map((action) => new ACTION_TOOL_MAP[action](toolConfig))
}
