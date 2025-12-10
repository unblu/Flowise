import { interrupt } from '@langchain/langgraph'
import { AIMessage, BaseMessageLike, HumanMessage } from '@langchain/core/messages'
import { ICommonObject, IHumanInput, INode, INodeData, INodeParams, INodeOutputsValue } from '../../../../src/Interface'
import { getStateFromInput, getMessagesFromInput } from '../../utils'

/**
 * QuickReply structure following Unblu API format
 */
interface IQuickReply {
    $_type: 'QuickReply'
    text: string
}

/**
 * TextPostMessageData structure following Unblu REST API format
 * @see https://www.unblu.com/en/docs/latest/reference/unblu-web-api/#operation/botsSendDialogMessage
 */
interface ITextPostMessageData {
    $_type: 'TextPostMessageData'
    type: 'TEXT'
    text: string
    textType: 'SIMPLE_TEXT' | 'MARKDOWN'
    fallbackText?: string
    locale?: string
    quickReplies?: IQuickReply[]
}

class UnbluTextMessage_Agentflow implements INode {
    label: string
    name: string
    version: number
    description: string
    type: string
    icon: string
    category: string
    color: string
    baseClasses: string[]
    inputs: INodeParams[]
    outputs: INodeOutputsValue[]

    constructor() {
        this.label = 'Unblu Text Message'
        this.name = 'unbluTextMessageAgentflow'
        this.version = 1.0
        this.type = 'UnbluTextMessage'
        this.icon = '' // Empty string - icon comes from AGENTFLOW_ICONS based on node name
        this.category = 'Unblu Messages'
        this.description = 'Send a text message to the user in Unblu format'
        this.color = '#00A6B4'
        this.baseClasses = [this.type]
        this.inputs = [
            {
                label: 'Text',
                name: 'text',
                type: 'string',
                description: 'The message text content to send to the user',
                placeholder: 'Enter your message here...',
                acceptVariable: true,
                rows: 4
            },
            {
                label: 'Text Type',
                name: 'textType',
                type: 'options',
                description: 'How the text should be interpreted',
                options: [
                    {
                        label: 'Simple Text',
                        name: 'SIMPLE_TEXT',
                        description: 'Text will be interpreted as simple text with auto link detection'
                    },
                    {
                        label: 'Markdown',
                        name: 'MARKDOWN',
                        description: 'Text will be interpreted as Markdown'
                    }
                ],
                default: 'SIMPLE_TEXT'
            },
            {
                label: 'Fallback Text',
                name: 'fallbackText',
                type: 'string',
                description:
                    'Optional fallback text used for push notifications and conversation overview. Must not contain markdown.',
                placeholder: 'Plain text fallback...',
                acceptVariable: true,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Locale',
                name: 'locale',
                type: 'string',
                description:
                    'Optional source language of the message (BCP 47 language tag, e.g., "en-US", "de-CH"). If not provided, language will be auto-detected.',
                placeholder: 'en-US',
                acceptVariable: true,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Quick Replies',
                name: 'quickReplies',
                type: 'array',
                description:
                    'Quick reply buttons shown to the user (max 13, each max 40 characters). When provided, the workflow automatically waits for the user to select one.',
                optional: true,
                array: [
                    {
                        label: 'Reply',
                        name: 'text',
                        type: 'string',
                        placeholder: 'Quick reply text (max 40 chars)'
                    }
                ]
            }
        ]
        this.outputs = [
            {
                label: 'Next',
                name: 'next'
            }
        ]
    }

    /**
     * Build QuickReply array from datagrid input
     */
    private buildQuickReplies(quickRepliesInput: ICommonObject[] | undefined): IQuickReply[] | undefined {
        if (!quickRepliesInput || quickRepliesInput.length === 0) {
            return undefined
        }

        return quickRepliesInput.map((qr) => ({
            $_type: 'QuickReply' as const,
            text: String(qr.text || '').substring(0, 40) // Max 40 chars per Unblu API
        }))
    }

    /**
     * LangGraph-compatible execution
     *
     * Behavior:
     * - If quickReplies are provided: automatically waits for user selection via interrupt()
     * - After user selects a quick reply: the selected value becomes output.content
     * - If no quickReplies: returns the text message immediately
     */
    async run(nodeData: INodeData, input: string | ICommonObject, options: ICommonObject): Promise<any> {
        // Extract inputs
        const text = (nodeData.inputs?.text as string) || ''
        const textType = (nodeData.inputs?.textType as 'SIMPLE_TEXT' | 'MARKDOWN') || 'SIMPLE_TEXT'
        const fallbackText = nodeData.inputs?.fallbackText as string | undefined
        const locale = nodeData.inputs?.locale as string | undefined
        const quickRepliesInput = nodeData.inputs?.quickReplies as ICommonObject[] | undefined

        // Extract state and messages from LangGraph input
        const state = getStateFromInput(input)
        const runtimeMessages = getMessagesFromInput(input)

        // For backwards compatibility, also check options
        const pastChatHistory = (options.pastChatHistory as BaseMessageLike[]) ?? []
        const allMessages = [...pastChatHistory, ...runtimeMessages]

        // Build QuickReplies array (max 13 per Unblu API)
        const quickReplies = this.buildQuickReplies(quickRepliesInput?.slice(0, 13))
        const hasQuickReplies = quickReplies && quickReplies.length > 0

        // Build the TextPostMessageData output structure
        const messageData: ITextPostMessageData = {
            $_type: 'TextPostMessageData',
            type: 'TEXT',
            text: text,
            textType: textType
        }

        // Add optional fields only if they have values
        if (fallbackText) {
            messageData.fallbackText = fallbackText
        }
        if (locale) {
            messageData.locale = locale
        }
        if (hasQuickReplies) {
            messageData.quickReplies = quickReplies
        }

        // Build input object for UI display
        const inputData: ICommonObject = {
            text,
            textType
        }
        if (fallbackText) inputData.fallbackText = fallbackText
        if (locale) inputData.locale = locale
        if (quickRepliesInput) inputData.quickReplies = quickRepliesInput

        // If quickReplies are provided, automatically use interrupt pattern
        // This shows the message with buttons and waits for user selection
        if (hasQuickReplies) {
            // Build the interrupt payload with quickReplies for the UI
            const interruptPayload = {
                description: text,
                messageData: messageData,
                nodeId: nodeData.id,
                // Quick replies are shown as buttons in the UI
                quickReplies: quickReplies,
                // Disable free-form feedback since we want button selection
                enableFeedback: false
            }

            // Call interrupt() - pauses execution until user selects a quick reply
            // On resume: returns the humanInput with the selected value
            const humanInput: IHumanInput = interrupt(interruptPayload)

            // User has selected a quick reply - the selected value is in feedback or type
            const selectedValue = humanInput?.feedback || humanInput?.type || ''

            // Build response messages
            const responseMessages: BaseMessageLike[] = [new AIMessage(text)]
            if (selectedValue) {
                responseMessages.push(new HumanMessage(selectedValue))
            }

            // Return with the SELECTED QUICK REPLY VALUE as content
            // This is what gets passed to the next node
            return {
                messages: responseMessages,
                state,
                output: {
                    ...messageData,
                    selectedQuickReply: selectedValue,
                    content: selectedValue // The selected quick reply is the output
                },
                input: { ...inputData, messages: allMessages },
                chatHistory: [
                    { role: 'assistant', content: text },
                    ...(selectedValue ? [{ role: 'user', content: selectedValue }] : [])
                ]
            }
        }

        // No quick replies - return immediately with the message
        const messages: BaseMessageLike[] = [new AIMessage(text)]

        return {
            messages,
            state,
            output: {
                ...messageData,
                content: text
            },
            input: inputData,
            chatHistory: [{ role: 'assistant', content: text }]
        }
    }
}

module.exports = { nodeClass: UnbluTextMessage_Agentflow }
