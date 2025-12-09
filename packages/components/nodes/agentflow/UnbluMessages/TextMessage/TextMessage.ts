import { ICommonObject, INode, INodeData, INodeParams } from '../../../../src/Interface'
import { IQuickReply, IUnbluMessageOptions, UnbluMessageUtils } from '../UnbluMessageBase'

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
                description: 'Optional quick reply buttons (max 13, each max 40 characters)',
                optional: true,
                additionalParams: true,
                array: [
                    {
                        label: 'Replie',
                        name: 'text',
                        type: 'string',
                        placeholder: 'Quick reply text (max 40 chars)'
                    }
                ]
            },
            {
                label: 'Wait for Response',
                name: 'waitForResponse',
                type: 'boolean',
                description: 'Pause the workflow and wait for the user to respond before continuing',
                default: false
            }
        ]
    }

    async run(nodeData: INodeData, _: string, options: ICommonObject): Promise<any> {
        const unbluOptions = options as IUnbluMessageOptions

        // Extract inputs
        const text = (nodeData.inputs?.text as string) || ''
        const textType = (nodeData.inputs?.textType as 'SIMPLE_TEXT' | 'MARKDOWN') || 'SIMPLE_TEXT'
        const fallbackText = nodeData.inputs?.fallbackText as string | undefined
        const locale = nodeData.inputs?.locale as string | undefined
        const quickRepliesInput = nodeData.inputs?.quickReplies as ICommonObject[] | undefined
        const waitForResponse = nodeData.inputs?.waitForResponse as boolean

        // Get humanInput if this is a resume execution
        const humanInput = UnbluMessageUtils.getHumanInput(nodeData)

        // Get state and chat history
        const state = UnbluMessageUtils.getState(unbluOptions)
        const chatHistory = UnbluMessageUtils.getChatHistory(unbluOptions)

        // Build QuickReplies array (max 13 per Unblu API)
        const quickReplies = UnbluMessageUtils.buildQuickReplies(quickRepliesInput?.slice(0, 13))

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
        if (quickReplies && quickReplies.length > 0) {
            messageData.quickReplies = quickReplies
        }

        // Build input object for tracking
        const inputData: ICommonObject = {
            text,
            textType,
            waitForResponse
        }
        if (fallbackText) inputData.fallbackText = fallbackText
        if (locale) inputData.locale = locale
        if (quickRepliesInput) inputData.quickReplies = quickRepliesInput

        // Path 2: Resume execution - user has responded
        if (humanInput && waitForResponse) {
            const messages = [
                ...chatHistory,
                {
                    role: 'user',
                    content: humanInput.feedback || humanInput.type
                }
            ]

            return UnbluMessageUtils.createResponseOutput(nodeData, this.name, humanInput, messages, messageData, state)
        }

        // Path 1: Initial execution
        if (waitForResponse) {
            // Stream the message text if SSE is available
            UnbluMessageUtils.streamText(unbluOptions, text)

            // Return output that will trigger STOPPED state
            return UnbluMessageUtils.createWaitingOutput(nodeData, this.name, inputData, messageData, state, text)
        }

        // No waiting - return immediately with the message data
        return UnbluMessageUtils.createImmediateOutput(nodeData, this.name, inputData, messageData, state)
    }
}

module.exports = { nodeClass: UnbluTextMessage_Agentflow }
