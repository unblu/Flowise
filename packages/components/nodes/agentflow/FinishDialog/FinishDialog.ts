import { ICommonObject, INode, INodeData, INodeParams } from '../../../src/Interface'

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
                label: 'Result Code',
                name: 'resultCode',
                type: 'options',
                description: 'The result code to return to Unblu when finishing the conversation',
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

    async run(nodeData: INodeData, _: string, options: ICommonObject): Promise<any> {
        // Ensure resultCode has a valid default value
        const resultCode = (nodeData.inputs?.resultCode as string) || 'SOLVED'
        const state = options.agentflowRuntime?.state as ICommonObject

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

        const returnOutput = {
            id: nodeData.id,
            name: this.name,
            input: {
                resultCode
            },
            output: {
                resultCode,
                isFinished: true,
                content
            },
            state
        }

        return returnOutput
    }
}

module.exports = { nodeClass: FinishDialog_Agentflow }
