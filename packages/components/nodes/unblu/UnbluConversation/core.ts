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
    conversationId: z.string().describe('ID of the conversation to retrieve')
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
                $type: 'ConversationCreationData'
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
            description: 'Get details of a specific Unblu conversation by its ID.',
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
            return await this.makeUnbluRequest({
                endpoint: `conversations/${conversationId}/read`,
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
                $type: 'ConversationQuery',
                pageSize: params.maxResults || 50
            }

            if (params.stateFilter) {
                body.searchFilters = [
                    {
                        $type: 'StateConversationSearchFilter',
                        field: 'STATE',
                        operator: 'EQUALS',
                        value: params.stateFilter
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
                $type: 'ConversationParticipationData',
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
                $type: 'PersonIdData',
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
                $type: 'StringData',
                value: topic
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
                $type: 'BotPostMessage',
                conversationId: conversationId,
                senderPersonId: senderPersonId,
                messageData: {
                    $type: 'TextPostMessageData',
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
                $type: typeMap[recipientType],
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

// Factory function to create tools based on selected actions
export const createUnbluConversationTools = (args?: UnbluRequestParameters): DynamicStructuredTool[] => {
    const tools: DynamicStructuredTool[] = []
    const actions = args?.actions || []
    const apiSecret = args?.apiSecret || ''
    const baseUrl = args?.baseUrl || ''
    const defaultParams = args?.defaultParams || {}

    const toolConfig = { apiSecret, baseUrl, defaultParams }

    if (actions.includes('createConversation')) {
        tools.push(new CreateConversationTool(toolConfig))
    }

    if (actions.includes('getConversation')) {
        tools.push(new GetConversationTool(toolConfig))
    }

    if (actions.includes('listConversations')) {
        tools.push(new ListConversationsTool(toolConfig))
    }

    if (actions.includes('endConversation')) {
        tools.push(new EndConversationTool(toolConfig))
    }

    if (actions.includes('addParticipant')) {
        tools.push(new AddParticipantTool(toolConfig))
    }

    if (actions.includes('setAssignedAgent')) {
        tools.push(new SetAssignedAgentTool(toolConfig))
    }

    if (actions.includes('setTopic')) {
        tools.push(new SetTopicTool(toolConfig))
    }

    if (actions.includes('sendBotMessage')) {
        tools.push(new SendBotMessageTool(toolConfig))
    }

    if (actions.includes('setRecipient')) {
        tools.push(new SetRecipientTool(toolConfig))
    }

    return tools
}
