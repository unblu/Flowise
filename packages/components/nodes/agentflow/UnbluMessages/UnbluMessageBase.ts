import { BaseMessageLike } from '@langchain/core/messages'
import { ICommonObject, IHumanInput, INodeData, IServerSideEventStreamer } from '../../../src/Interface'

/**
 * Base interface for Unblu message data following the Unblu REST API format
 */
export interface IUnbluMessageData {
    $_type: string
    type: string
    fallbackText?: string
    locale?: string
}

/**
 * QuickReply structure following Unblu API format
 */
export interface IQuickReply {
    $_type: 'QuickReply'
    text: string
    availableTranslations?: Array<{
        $_type: 'QuickReplyTranslation'
        language: string
        text: string
    }>
}

/**
 * Options for Unblu message node execution
 */
export interface IUnbluMessageOptions extends ICommonObject {
    agentflowRuntime?: {
        state: ICommonObject
        chatHistory: BaseMessageLike[]
    }
    pastChatHistory?: BaseMessageLike[]
    sseStreamer?: IServerSideEventStreamer
    chatId?: string
}

/**
 * Result structure for Unblu message node output
 */
export interface IUnbluMessageNodeOutput {
    id: string
    name: string
    input: ICommonObject
    output: ICommonObject
    state?: ICommonObject
    chatHistory?: Array<{ role: string; content: string }>
}

/**
 * Helper functions for Unblu message nodes
 */
export const UnbluMessageUtils = {
    /**
     * Extract humanInput from node data
     */
    getHumanInput(nodeData: INodeData): IHumanInput | undefined {
        const _humanInput = nodeData.inputs?.humanInput
        if (!_humanInput) return undefined
        return typeof _humanInput === 'string' ? JSON.parse(_humanInput) : _humanInput
    },

    /**
     * Get runtime state from options
     */
    getState(options: IUnbluMessageOptions): ICommonObject {
        return options.agentflowRuntime?.state ?? {}
    },

    /**
     * Get combined chat history from options
     */
    getChatHistory(options: IUnbluMessageOptions): BaseMessageLike[] {
        const pastChatHistory = options.pastChatHistory ?? []
        const runtimeChatHistory = options.agentflowRuntime?.chatHistory ?? []
        return [...pastChatHistory, ...runtimeChatHistory]
    },

    /**
     * Stream text content via SSE if available
     */
    streamText(options: IUnbluMessageOptions, text: string): void {
        if (options.sseStreamer && options.chatId) {
            options.sseStreamer.streamTokenEvent(options.chatId, text)
        }
    },

    /**
     * Check if streaming is available
     */
    isStreamable(options: IUnbluMessageOptions): boolean {
        return options.sseStreamer !== undefined
    },

    /**
     * Build QuickReply array from datagrid input
     */
    buildQuickReplies(quickRepliesInput: ICommonObject[] | undefined): IQuickReply[] | undefined {
        if (!quickRepliesInput || quickRepliesInput.length === 0) {
            return undefined
        }

        return quickRepliesInput.map((qr) => ({
            $_type: 'QuickReply' as const,
            text: String(qr.text || '').substring(0, 40) // Max 40 chars per Unblu API
        }))
    },

    /**
     * Create the base node output structure for when waiting for response (initial execution)
     */
    createWaitingOutput(
        nodeData: INodeData,
        nodeName: string,
        input: ICommonObject,
        messageData: IUnbluMessageData,
        state: ICommonObject,
        displayText: string
    ): IUnbluMessageNodeOutput {
        return {
            id: nodeData.id,
            name: nodeName,
            input,
            output: {
                ...messageData,
                content: displayText
            },
            state,
            chatHistory: [{ role: 'assistant', content: displayText }]
        }
    },

    /**
     * Create the node output structure for when user has responded (resume execution)
     */
    createResponseOutput(
        nodeData: INodeData,
        nodeName: string,
        humanInput: IHumanInput,
        messages: BaseMessageLike[],
        messageData: IUnbluMessageData,
        state: ICommonObject
    ): IUnbluMessageNodeOutput {
        const output: IUnbluMessageNodeOutput = {
            id: nodeData.id,
            name: nodeName,
            input: { ...humanInput, messages },
            output: {
                ...messageData,
                userResponse: humanInput.feedback || humanInput.type
            },
            state
        }

        if (humanInput.feedback) {
            output.chatHistory = [{ role: 'user', content: humanInput.feedback }]
        }

        return output
    },

    /**
     * Create the node output structure for immediate execution (no waiting)
     */
    createImmediateOutput(
        nodeData: INodeData,
        nodeName: string,
        input: ICommonObject,
        messageData: IUnbluMessageData,
        state: ICommonObject
    ): IUnbluMessageNodeOutput {
        return {
            id: nodeData.id,
            name: nodeName,
            input,
            output: messageData,
            state
        }
    }
}
