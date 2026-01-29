import { interrupt } from '@langchain/langgraph'
import { AIMessage, BaseMessageLike, HumanMessage } from '@langchain/core/messages'
import { ICommonObject, IHumanInput, INode, INodeData, INodeParams, INodeOutputsValue } from '../../../../src/Interface'
import { getStateFromInput, getMessagesFromInput } from '../../utils'
import { UnbluMessageUtils, IQuickReply } from '../UnbluMessageBase'
import { createNodeMetadataTracker } from '../../nodeMetadata'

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
    categories: string[]
    color: string
    baseClasses: string[]
    inputs: INodeParams[]
    outputs: INodeOutputsValue[]

    constructor() {
        this.label = 'Text Message'
        this.name = 'unbluTextMessageAgentflow'
        this.version = 1.0
        this.type = 'UnbluTextMessage'
        this.icon = '' // Empty string - icon comes from AGENTFLOW_ICONS based on node name
        this.category = 'Chat Messages'
        this.categories = ['Chat Messages', 'Dialog Messages']
        this.description = 'Send a text message to the user'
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
                label: 'Wait for Response',
                name: 'waitForResponse',
                type: 'boolean',
                description:
                    'When enabled, the workflow pauses and waits for the user to respond before continuing. The user can type their own message or select a Quick Reply if available.',
                default: false
            },
            {
                label: 'Quick Replies',
                name: 'quickReplies',
                type: 'array',
                description:
                    'Optional quick reply buttons shown to the user (max 13, each max 40 characters). These are suggested responses the user can click. Enable "Wait for Response" to pause the workflow and let the user respond.',
                optional: true,
                array: [
                    {
                        label: 'Reply',
                        name: 'text',
                        type: 'string',
                        placeholder: 'Quick reply text (max 40 chars)'
                    }
                ]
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
     * LangGraph-compatible execution
     *
     * Behavior:
     * - If waitForResponse is enabled: pauses workflow via interrupt() and waits for user input
     * - User can type their own message OR select a Quick Reply (if available)
     * - If waitForResponse is disabled: returns the text message immediately (Quick Replies are just displayed)
     */
    async run(nodeData: INodeData, input: string | ICommonObject, options: ICommonObject): Promise<any> {
        const tracker = createNodeMetadataTracker()

        // Extract inputs
        const text = (nodeData.inputs?.text as string) || ''
        const textType = (nodeData.inputs?.textType as 'SIMPLE_TEXT' | 'MARKDOWN') || 'SIMPLE_TEXT'
        const fallbackText = nodeData.inputs?.fallbackText as string | undefined
        const locale = nodeData.inputs?.locale as string | undefined
        const quickRepliesInput = nodeData.inputs?.quickReplies as ICommonObject[] | undefined
        const waitForResponse = (nodeData.inputs?.waitForResponse as boolean) ?? false

        // Extract state and messages from LangGraph input
        const state = getStateFromInput(input)
        const runtimeMessages = getMessagesFromInput(input)

        // For backwards compatibility, also check options
        const pastChatHistory = (options.pastChatHistory as BaseMessageLike[]) ?? []
        const allMessages = [...pastChatHistory, ...runtimeMessages]

        // Build QuickReplies array (max 13 per Unblu API)
        const quickReplies = UnbluMessageUtils.buildQuickReplies(quickRepliesInput?.slice(0, 13))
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
            textType,
            waitForResponse
        }
        if (fallbackText) inputData.fallbackText = fallbackText
        if (locale) inputData.locale = locale
        if (quickRepliesInput) inputData.quickReplies = quickRepliesInput

        // If waitForResponse is enabled, use interrupt pattern to pause workflow
        if (waitForResponse) {
            // Build the interrupt payload
            // Use effectiveNodeId if available (includes subgraph prefix for flattened graphs)
            const interruptPayload = {
                description: text,
                messageData: messageData,
                nodeId: options.effectiveNodeId || nodeData.id,
                // Include quick replies if available (shown as buttons in UI)
                quickReplies: hasQuickReplies ? quickReplies : undefined,
                // Enable free-form text input - user can type OR click quick reply
                enableFeedback: true,
                // Include nodeOutput for UI display when interrupt occurs
                // This is used by interruptHandler to stream proper node result to the UI
                nodeOutput: {
                    content: text,
                    nodeResult: messageData
                }
            }

            // Call interrupt() - pauses execution until user responds
            // On resume: returns the humanInput with the user's response
            const humanInput: IHumanInput = interrupt(interruptPayload)

            // User has responded - get the value from feedback (text input or quick reply selection)
            const userResponse = humanInput?.feedback || humanInput?.type || ''

            // Build response messages
            const responseMessages: BaseMessageLike[] = [new AIMessage(text)]
            if (userResponse) {
                responseMessages.push(new HumanMessage(userResponse))
            }

            // Return with the user's response as content
            // This is what gets passed to the next node
            return {
                messages: responseMessages,
                state,
                output: {
                    content: userResponse, // The user's response is the output
                    nodeResult: {
                        ...messageData,
                        userResponse: userResponse
                    }
                },
                __nodeMetadata: tracker.finish(),
                input: { ...inputData, messages: allMessages },
                chatHistory: [
                    { role: 'assistant', content: text },
                    ...(userResponse ? [{ role: 'user', content: userResponse }] : [])
                ]
            }
        }

        // No waiting - return immediately with the message
        // Quick Replies are included in messageData but workflow continues immediately
        const messages: BaseMessageLike[] = [new AIMessage(text)]

        return {
            messages,
            state,
            output: {
                content: text,
                nodeResult: {
                    ...messageData
                }
            },
            __nodeMetadata: tracker.finish(),
            input: inputData,
            chatHistory: [{ role: 'assistant', content: text }]
        }
    }
}

module.exports = { nodeClass: UnbluTextMessage_Agentflow }
