import { BaseChatModel } from '@langchain/core/language_models/chat_models'
import { interrupt } from '@langchain/langgraph'
import {
    ICommonObject,
    ICondition,
    IHumanInput,
    INode,
    INodeData,
    INodeOptionsValue,
    INodeOutputsValue,
    INodeParams,
    IServerSideEventStreamer
} from '../../../src/Interface'
import { AIMessage, AIMessageChunk, BaseMessageLike, HumanMessage } from '@langchain/core/messages'
import { DEFAULT_HUMAN_INPUT_DESCRIPTION, DEFAULT_HUMAN_INPUT_DESCRIPTION_HTML } from '../prompt'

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

class HumanInput_Agentflow implements INode {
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
    outputs: INodeOutputsValue[]

    constructor() {
        this.label = 'Human Input'
        this.name = 'humanInputAgentflow'
        this.version = 1.0
        this.type = 'HumanInput'
        this.category = 'Agent Flows'
        this.description = 'Request human input, approval or rejection during execution'
        this.color = '#6E6EFD'
        this.baseClasses = [this.type]
        this.inputs = [
            {
                label: 'Description Type',
                name: 'humanInputDescriptionType',
                type: 'options',
                options: [
                    {
                        label: 'Fixed',
                        name: 'fixed',
                        description: 'Specify a fixed description'
                    },
                    {
                        label: 'Dynamic',
                        name: 'dynamic',
                        description: 'Use LLM to generate a description'
                    }
                ]
            },
            {
                label: 'Description',
                name: 'humanInputDescription',
                type: 'string',
                placeholder: 'Are you sure you want to proceed?',
                acceptVariable: true,
                rows: 4,
                show: {
                    humanInputDescriptionType: 'fixed'
                }
            },
            {
                label: 'Model',
                name: 'humanInputModel',
                type: 'asyncOptions',
                loadMethod: 'listModels',
                loadConfig: true,
                show: {
                    humanInputDescriptionType: 'dynamic'
                }
            },
            {
                label: 'Prompt',
                name: 'humanInputModelPrompt',
                type: 'string',
                default: DEFAULT_HUMAN_INPUT_DESCRIPTION_HTML,
                acceptVariable: true,
                generateInstruction: true,
                rows: 4,
                show: {
                    humanInputDescriptionType: 'dynamic'
                }
            },
            {
                label: 'Enable Feedback',
                name: 'humanInputEnableFeedback',
                type: 'boolean',
                default: true
            }
        ]
        this.outputs = [
            {
                label: 'Proceed',
                name: 'proceed'
            },
            {
                label: 'Reject',
                name: 'reject'
            }
        ]
    }

    //@ts-ignore
    loadMethods = {
        async listModels(_: INodeData, options: ICommonObject): Promise<INodeOptionsValue[]> {
            const componentNodes = options.componentNodes as {
                [key: string]: INode
            }

            const returnOptions: INodeOptionsValue[] = []
            for (const nodeName in componentNodes) {
                const componentNode = componentNodes[nodeName]
                if (componentNode.category === 'Chat Models') {
                    if (componentNode.tags?.includes('LlamaIndex')) {
                        continue
                    }
                    returnOptions.push({
                        label: componentNode.label,
                        name: nodeName,
                        imageSrc: componentNode.icon
                    })
                }
            }
            return returnOptions
        }
    }

    /**
     * Generate the human input description (fixed or dynamic via LLM)
     * This is separated out so we can generate it BEFORE calling interrupt()
     */
    private async generateDescription(
        nodeData: INodeData,
        allMessages: BaseMessageLike[],
        options: ICommonObject
    ): Promise<string> {
        const humanInputDescriptionType = nodeData.inputs?.humanInputDescriptionType as string
        const model = nodeData.inputs?.humanInputModel as string
        const modelConfig = nodeData.inputs?.humanInputModelConfig as ICommonObject
        const _humanInputModelPrompt = nodeData.inputs?.humanInputModelPrompt as string
        const humanInputModelPrompt = _humanInputModelPrompt ? _humanInputModelPrompt : DEFAULT_HUMAN_INPUT_DESCRIPTION

        let humanInputDescription = ''

        if (humanInputDescriptionType === 'fixed') {
            const userDefinedDescription = nodeData.inputs?.humanInputDescription as string

            if (userDefinedDescription === undefined || userDefinedDescription === null) {
                const lastMessage = allMessages.length > 0 ? (allMessages[allMessages.length - 1] as any).content || '' : ''
                humanInputDescription = lastMessage ? `${lastMessage}\n\nDo you want to proceed?` : 'Do you want to proceed?'
            } else {
                humanInputDescription = userDefinedDescription
            }
        } else {
            if (model && modelConfig) {
                const nodeInstanceFilePath = options.componentNodes[model].filePath as string
                const nodeModule = await import(nodeInstanceFilePath)
                const newNodeInstance = new nodeModule.nodeClass()
                const newNodeData = {
                    ...nodeData,
                    credential: modelConfig['FLOWISE_CREDENTIAL_ID'],
                    inputs: {
                        ...nodeData.inputs,
                        ...modelConfig
                    }
                }
                const llmNodeInstance = (await newNodeInstance.init(newNodeData, '', options)) as BaseChatModel
                const messages = [
                    ...allMessages,
                    {
                        role: 'user',
                        content: humanInputModelPrompt || DEFAULT_HUMAN_INPUT_DESCRIPTION
                    }
                ]

                const response = await llmNodeInstance.invoke(messages)
                humanInputDescription = response.content as string
            }
        }

        return humanInputDescription
    }

    /**
     * LangGraph-compatible execution using native interrupt()
     *
     * IMPORTANT: This node calls interrupt() directly to properly handle the
     * human-in-the-loop pattern. The interrupt() function:
     * - On first call: throws GraphInterrupt, pausing execution
     * - On resume: returns the humanInput value from Command({resume: ...})
     *
     * By calling interrupt() BEFORE streaming, we ensure the description
     * is only streamed once (on first execution), not on resume.
     */
    async run(nodeData: INodeData, input: string | ICommonObject, options: ICommonObject): Promise<any> {
        const humanInputEnableFeedback = nodeData.inputs?.humanInputEnableFeedback as boolean

        // Extract state and messages from LangGraph input
        const state = getStateFromInput(input)
        const runtimeMessages = getMessagesFromInput(input)

        // For backwards compatibility, also check options
        const pastChatHistory = (options.pastChatHistory as BaseMessageLike[]) ?? []
        const allMessages = [...pastChatHistory, ...runtimeMessages]

        const chatId = options.chatId as string
        const isStreamable = options.sseStreamer !== undefined

        // Generate the description FIRST (before interrupt)
        // This is idempotent - generating the same description twice is fine
        const humanInputDescription = await this.generateDescription(nodeData, allMessages, options)

        // Build the interrupt payload
        // The description is passed in the payload so the interruptHandler can stream it
        // We do NOT stream here because this code runs again on resume
        const interruptPayload = {
            description: humanInputDescription,
            enableFeedback: humanInputEnableFeedback,
            nodeId: nodeData.id
        }

        // Call interrupt() - this is the key pattern:
        // - First execution: interrupt() throws GraphInterrupt, execution pauses
        // - Resume: interrupt() returns the humanInput value from Command({resume: ...})
        //
        // IMPORTANT: We do NOT stream the description here because:
        // 1. Code before interrupt() runs again on resume
        // 2. The interruptHandler streams the description when it detects the interrupt
        const humanInput: IHumanInput = interrupt(interruptPayload)

        // If we get here, we're resumed and have humanInput
        const outcomes: Partial<ICondition>[] & Partial<IHumanInput>[] = [
            {
                type: 'proceed',
                startNodeId: humanInput?.startNodeId,
                feedback: humanInputEnableFeedback && humanInput?.feedback ? humanInput.feedback : undefined,
                isFulfilled: false
            },
            {
                type: 'reject',
                startNodeId: humanInput?.startNodeId,
                feedback: humanInputEnableFeedback && humanInput?.feedback ? humanInput.feedback : undefined,
                isFulfilled: false
            }
        ]

        switch (humanInput?.type) {
            case 'proceed':
                outcomes[0].isFulfilled = true
                break
            case 'reject':
                outcomes[1].isFulfilled = true
                break
        }

        // Build response messages
        const responseMessages: BaseMessageLike[] = [new AIMessage(humanInputDescription)]
        if (humanInput.feedback) {
            responseMessages.push(new HumanMessage(humanInput.feedback))
        }

        // Return LangGraph-compatible state update after resume with additional fields for UI display
        return {
            messages: responseMessages,
            state,
            output: {
                conditions: outcomes,
                matchedIndex: humanInput?.type === 'proceed' ? 0 : 1,
                content: humanInputDescription
            },
            // Additional fields for UI Execution display (backwards compatible)
            input: { messages: [...pastChatHistory, ...runtimeMessages], humanInputEnableFeedback },
            chatHistory: [{ role: 'assistant', content: humanInputDescription }]
        }
    }
}

module.exports = { nodeClass: HumanInput_Agentflow }
