import { ICommonObject, INode, INodeData, INodeParams } from '../../../src/Interface'
import { parseJsonBody } from '../../../src/utils'

/**
 * Helper to extract state from LangGraph input
 */
function getStateFromInput(input: any): ICommonObject {
    if (typeof input === 'object' && input?.state) {
        return input.state
    }
    return {}
}

class Iteration_Agentflow implements INode {
    label: string
    name: string
    version: number
    description: string
    type: string
    icon: string
    category: string
    color: string
    baseClasses: string[]
    documentation?: string
    credential: INodeParams
    inputs: INodeParams[]

    constructor() {
        this.label = 'Iteration'
        this.name = 'iterationAgentflow'
        this.version = 1.0
        this.type = 'Iteration'
        this.category = 'Agent Flows'
        this.description = 'Execute the nodes within the iteration block through N iterations'
        this.baseClasses = [this.type]
        this.color = '#9C89B8'
        this.inputs = [
            {
                label: 'Array Input',
                name: 'iterationInput',
                type: 'string',
                description: 'The input array to iterate over',
                acceptVariable: true,
                rows: 4
            }
        ]
    }

    /**
     * LangGraph-compatible execution
     *
     * Returns a state update with:
     * - state: Current state with iteration array
     * - output: Iteration input array for processing
     */
    async run(nodeData: INodeData, input: string | ICommonObject, _options: ICommonObject): Promise<any> {
        const iterationInput = nodeData.inputs?.iterationInput

        // Helper function to clean JSON strings with redundant backslashes
        const safeParseJson = (str: string): string => {
            try {
                return parseJsonBody(str)
            } catch {
                // Try parsing after cleaning
                return parseJsonBody(str.replace(/\\(["'[\]{}])/g, '$1'))
            }
        }

        const iterationInputArray =
            typeof iterationInput === 'string' && iterationInput !== '' ? safeParseJson(iterationInput) : iterationInput

        if (!iterationInputArray || !Array.isArray(iterationInputArray)) {
            throw new Error('Invalid input array')
        }

        // Get state from LangGraph input
        const state = getStateFromInput(input)

        // Return LangGraph-compatible state update with additional fields for UI display
        return {
            state,
            output: {
                iterationInput: iterationInputArray
            },
            // Additional fields for UI Execution display (backwards compatible)
            input: {
                iterationInput: iterationInputArray
            }
        }
    }
}

module.exports = { nodeClass: Iteration_Agentflow }
