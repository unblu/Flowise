import { ICommonObject, IDatabaseEntity, INode, INodeData, INodeOptionsValue, INodeParams } from '../../../src/Interface'
import { DataSource } from 'typeorm'
import { BaseMessageLike } from '@langchain/core/messages'

/**
 * Helper to extract state from LangGraph input
 */
function getStateFromInput(input: any): ICommonObject {
    if (typeof input === 'object' && input?.state) {
        return input.state
    }
    return {}
}

/**
 * Helper to extract messages from LangGraph input
 */
function getMessagesFromInput(input: any): BaseMessageLike[] {
    if (typeof input === 'object' && input?.messages) {
        return input.messages
    }
    return []
}

/**
 * Helper to extract user input string from LangGraph input
 */
function getUserInputFromInput(input: any): string {
    if (typeof input === 'string') {
        return input
    }
    if (typeof input === 'object') {
        return input.__userInput || input.question || ''
    }
    return ''
}

class ExecuteFlow_Agentflow implements INode {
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
        this.label = 'Execute Flow'
        this.name = 'executeFlowAgentflow'
        this.version = 2.0
        this.type = 'ExecuteFlow'
        this.category = 'Agent Flows'
        this.description = 'Execute another flow as a native LangGraph subgraph'
        this.baseClasses = [this.type]
        this.color = '#a3b18a'
        this.inputs = [
            {
                label: 'Select Flow',
                name: 'executeFlowSelectedFlow',
                type: 'asyncOptions',
                description: 'Select a flow to execute as a subgraph',
                loadMethod: 'listFlows'
            },
            {
                label: 'Input Question',
                name: 'executeFlowInput',
                type: 'string',
                description: 'Question/input to pass to the subgraph. Use {{state.variableName}} to access state variables.',
                rows: 2,
                acceptVariable: true,
                optional: true,
                placeholder: '{{state.userQuestion}}'
            }
        ]
    }

    //@ts-ignore
    loadMethods = {
        async listFlows(_: INodeData, options: ICommonObject): Promise<INodeOptionsValue[]> {
            const returnData: INodeOptionsValue[] = []

            const appDataSource = options.appDataSource as DataSource
            const databaseEntities = options.databaseEntities as IDatabaseEntity
            if (appDataSource === undefined || !appDataSource) {
                return returnData
            }

            const searchOptions = options.searchOptions || {}
            const chatflows = await appDataSource.getRepository(databaseEntities['ChatFlow']).findBy(searchOptions)

            for (let i = 0; i < chatflows.length; i += 1) {
                // Don't allow selecting the current flow (avoid infinite recursion)
                if (chatflows[i].id === options.chatflowid) {
                    continue
                }

                let cfType = 'Chatflow'
                if (chatflows[i].type === 'AGENTFLOW') {
                    cfType = 'Agentflow'
                } else if (chatflows[i].type === 'MULTIAGENT') {
                    cfType = 'Agentflow V1'
                }
                const data = {
                    label: chatflows[i].name,
                    name: chatflows[i].id,
                    description: cfType
                } as INodeOptionsValue
                returnData.push(data)
            }

            // order by label
            return returnData.sort((a, b) => a.label.localeCompare(b.label))
        }
    }

    /**
     * LangGraph-compatible execution
     *
     * Note: The actual subgraph execution happens automatically by LangGraph
     * because the subgraph is embedded at compile-time in subgraphBuilder.ts.
     *
     * This run method just handles the input question transformation.
     * LangGraph will pass the state through the embedded subgraph and return the result.
     *
     * Returns a state update with:
     * - state: Current state (will be passed to subgraph)
     * - messages: Current messages (will be passed to subgraph)
     */
    async run(nodeData: INodeData, input: string | ICommonObject, _options: ICommonObject): Promise<any> {
        const inputQuestion = nodeData.inputs?.executeFlowInput as string

        // Get current state and messages from LangGraph input
        const currentState = getStateFromInput(input)
        const messages = getMessagesFromInput(input)
        const userInput = getUserInputFromInput(input)

        // Build question for subgraph
        // The inputQuestion can contain state variable references like {{state.variableName}}
        let question = inputQuestion || userInput || ''

        // Replace state variables in question if needed
        if (question && question.includes('{{state.')) {
            const stateVarRegex = /\{\{state\.(\w+)\}\}/g
            question = question.replace(stateVarRegex, (_: string, varName: string) => {
                return currentState[varName] || ''
            })
        }

        // If we have a custom question, update __userInput for the subgraph
        const updatedInput = typeof input === 'object' ? { ...input } : { __userInput: input }
        if (question !== userInput) {
            updatedInput.__userInput = question
        }

        // Return LangGraph-compatible state update
        // LangGraph will handle the actual subgraph invocation
        return {
            state: currentState,
            messages: messages,
            __userInput: updatedInput.__userInput
        }
    }
}

module.exports = { nodeClass: ExecuteFlow_Agentflow }
