import { ICommonObject, INode, INodeData, INodeParams } from '../../../src/Interface'
import { AIMessage } from '@langchain/core/messages'
import { createNodeMetadataTracker } from '../nodeMetadata'

class DirectReply_Agentflow implements INode {
    label: string
    name: string
    version: number
    description: string
    type: string
    icon: string
    category: string
    color: string
    hideOutput: boolean
    hidden: boolean
    hint: string
    baseClasses: string[]
    documentation?: string
    credential: INodeParams
    inputs: INodeParams[]

    constructor() {
        this.label = 'Direct Reply'
        this.name = 'directReplyAgentflow'
        this.version = 1.0
        this.type = 'DirectReply'
        this.category = 'Agent Flows'
        this.hidden = true // Deprecated: Use TextMessage instead
        this.description = 'Directly reply to the user with a message'
        this.baseClasses = [this.type]
        this.color = '#4DDBBB'
        this.hideOutput = true
        this.inputs = [
            {
                label: 'Message',
                name: 'directReplyMessage',
                type: 'string',
                rows: 4,
                acceptVariable: true
            }
        ]
    }

    /**
     * LangGraph-compatible execution
     *
     * Returns a state update with:
     * - messages: AIMessage with the direct reply content
     * - state: Unchanged state from input
     * - output: The reply message content
     */
    async run(nodeData: INodeData, input: string | ICommonObject, _options: ICommonObject): Promise<any> {
        const tracker = createNodeMetadataTracker()

        const directReplyMessage = nodeData.inputs?.directReplyMessage as string

        // Get state from LangGraph input
        const inputState = typeof input === 'object' && input?.state ? input.state : {}

        // Return LangGraph-compatible state update with additional fields for UI display
        return {
            messages: [new AIMessage(directReplyMessage)],
            state: inputState,
            output: {
                content: directReplyMessage
            },
            __nodeMetadata: tracker.finish(),
            // Additional fields for UI Execution display (backwards compatible)
            input: {}
        }
    }
}

module.exports = { nodeClass: DirectReply_Agentflow }
