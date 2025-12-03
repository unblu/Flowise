import { ICommonObject, INode, INodeData, INodeParams } from '../../../src/Interface'
import { AIMessage, BaseMessageLike } from '@langchain/core/messages'

/**
 * Helper to extract state from LangGraph input
 */
function getStateFromInput(input: any): ICommonObject {
    if (typeof input === 'object' && input?.state) {
        return input.state
    }
    return {}
}

class FinishDialog_Agentflow implements INode {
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
    hideOutput: boolean

    constructor() {
        this.label = 'Finish Dialog'
        this.name = 'finishDialogAgentflow'
        this.version = 1.0
        this.type = 'FinishDialog'
        this.category = 'Agent Flows'
        this.description = 'Ends the dialog. Depending on the reason given and whether the dialog takes place during onboarding, reboarding, or offboarding, this will have specific effects.'
        this.baseClasses = [this.type]
        this.color = '#d32f2f'
        this.icon = 'finish.svg'
        this.hideOutput = true
        this.inputs = [
            {
                label: 'Reason',
                name: 'reason',
                type: 'options',
                description: 'The reason to finish the bot dialog',
                options: [
                    {
                        label: 'Hand Off',
                        name: 'HAND_OFF',
                        description: 'Hand off the conversation to a human agent'
                    },
                    {
                        label: 'Solved',
                        name: 'SOLVED',
                        description: 'The conversation was solved successfully'
                    },
                    {
                        label: 'Aborted',
                        name: 'ABORTED',
                        description: 'The conversation was aborted'
                    }
                ],
                default: 'SOLVED'
            }
        ]
    }

    /**
     * LangGraph-compatible execution
     */
    async run(nodeData: INodeData, input: string | ICommonObject, options: ICommonObject): Promise<any> {
        // Ensure resultCode has a valid default value
        const resultCode = (nodeData.inputs?.reason as string) || 'SOLVED'

        // Extract state from LangGraph input (compatible with both legacy and LangGraph)
        const state = getStateFromInput(input)

        // Create user-friendly message based on result code
        let content = ''
        switch (resultCode) {
            case 'HAND_OFF':
                content = 'This conversation will be handed off to a human agent.'
                break
            case 'SOLVED':
                content = 'This conversation has been resolved. Thank you!'
                break
            case 'ABORTED':
                content = 'This conversation has been terminated.'
                break
            default:
                // Fallback for any unexpected values
                content = 'This conversation has been resolved. Thank you!'
                break
        }

        // Build response messages
        const responseMessages: BaseMessageLike[] = [new AIMessage(content)]

        // Return LangGraph-compatible state update with additional fields for UI display
        return {
            messages: responseMessages,
            state,
            output: {
                resultCode,
                isFinished: true,
                content
            },
            // Additional fields for UI Execution display (backwards compatible)
            input: {
                resultCode
            }
        }
    }
}

module.exports = { nodeClass: FinishDialog_Agentflow }
