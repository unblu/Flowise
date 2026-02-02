import { ICommonObject, INode, INodeData, INodeParams } from '../../../src/Interface'
import { HumanMessage } from '@langchain/core/messages'
import { createNodeMetadataTracker } from '../nodeMetadata'

class Start_Agentflow implements INode {
    label: string
    name: string
    version: number
    description: string
    type: string
    icon: string
    category: string
    color: string
    hideInput: boolean
    hidden: boolean
    baseClasses: string[]
    documentation?: string
    credential: INodeParams
    inputs: INodeParams[]

    constructor() {
        this.label = 'Start'
        this.name = 'startAgentflow'
        this.version = 1.1
        this.type = 'Start'
        this.category = 'Agent Flows'
        this.hidden = true // Deprecated: Use UnbluBotStart (Dialog Bot Start) instead
        this.description = 'Starting point of the agentflow'
        this.baseClasses = [this.type]
        this.color = '#7EE787'
        this.hideInput = true
        this.inputs = [
            {
                label: 'Input Type',
                name: 'startInputType',
                type: 'options',
                options: [
                    {
                        label: 'Chat Input',
                        name: 'chatInput',
                        description: 'Start the conversation with chat input'
                    },
                    {
                        label: 'Form Input',
                        name: 'formInput',
                        description: 'Start the workflow with form inputs'
                    }
                ],
                default: 'chatInput'
            },
            {
                label: 'Form Title',
                name: 'formTitle',
                type: 'string',
                placeholder: 'Please Fill Out The Form',
                show: {
                    startInputType: 'formInput'
                }
            },
            {
                label: 'Form Description',
                name: 'formDescription',
                type: 'string',
                placeholder: 'Complete all fields below to continue',
                show: {
                    startInputType: 'formInput'
                }
            },
            {
                label: 'Form Input Types',
                name: 'formInputTypes',
                description: 'Specify the type of form input',
                type: 'array',
                show: {
                    startInputType: 'formInput'
                },
                array: [
                    {
                        label: 'Type',
                        name: 'type',
                        type: 'options',
                        options: [
                            {
                                label: 'String',
                                name: 'string'
                            },
                            {
                                label: 'Number',
                                name: 'number'
                            },
                            {
                                label: 'Boolean',
                                name: 'boolean'
                            },
                            {
                                label: 'Options',
                                name: 'options'
                            }
                        ],
                        default: 'string'
                    },
                    {
                        label: 'Label',
                        name: 'label',
                        type: 'string',
                        placeholder: 'Label for the input'
                    },
                    {
                        label: 'Variable Name',
                        name: 'name',
                        type: 'string',
                        placeholder: 'Variable name for the input (must be camel case)',
                        description: 'Variable name must be camel case. For example: firstName, lastName, etc.'
                    },
                    {
                        label: 'Add Options',
                        name: 'addOptions',
                        type: 'array',
                        show: {
                            'formInputTypes[$index].type': 'options'
                        },
                        array: [
                            {
                                label: 'Option',
                                name: 'option',
                                type: 'string'
                            }
                        ]
                    }
                ]
            },
            {
                label: 'Ephemeral Memory',
                name: 'startEphemeralMemory',
                type: 'boolean',
                description: 'Start fresh for every execution without past chat history',
                optional: true
            },
            {
                label: 'Flow State',
                name: 'startState',
                description: 'Runtime state during the execution of the workflow',
                type: 'array',
                optional: true,
                array: [
                    {
                        label: 'Key',
                        name: 'key',
                        type: 'string',
                        placeholder: 'Foo'
                    },
                    {
                        label: 'Value',
                        name: 'value',
                        type: 'string',
                        placeholder: 'Bar',
                        optional: true
                    }
                ]
            },
            {
                label: 'Persist State',
                name: 'startPersistState',
                type: 'boolean',
                description: 'Persist the state in the same session',
                optional: true
            }
        ]
    }

    /**
     * LangGraph-compatible execution
     *
     * Returns a state update with:
     * - messages: LangChain BaseMessage[] for the conversation
     * - state: Initial flow state from configuration
     * - output: Output data including form config, ephemeral memory flag, etc.
     */
    async run(nodeData: INodeData, input: string | Record<string, any>, options: ICommonObject): Promise<any> {
        const tracker = createNodeMetadataTracker()

        const _flowState = nodeData.inputs?.startState as string
        const startInputType = nodeData.inputs?.startInputType as string
        const startEphemeralMemory = nodeData.inputs?.startEphemeralMemory as boolean
        const startPersistState = nodeData.inputs?.startPersistState as boolean

        // Parse flow state configuration
        let flowStateArray = []
        if (_flowState) {
            try {
                flowStateArray = typeof _flowState === 'string' ? JSON.parse(_flowState) : _flowState
            } catch (error) {
                throw new Error('Invalid Flow State')
            }
        }

        // Build initial state from configuration
        let flowState: Record<string, any> = {}
        for (const state of flowStateArray) {
            flowState[state.key] = state.value
        }

        // Merge with input state from LangGraph (includes overrideConfig.startState and persisted state)
        // This allows API-driven state overrides via overrideConfig.startState
        // Merge order: UI config → inputState (inputState wins on conflicts)
        const inputState = typeof input === 'object' && input?.state ? input.state : {}
        if (inputState && Object.keys(inputState).length) {
            for (const key in inputState) {
                flowState[key] = inputState[key]
            }
        }

        // Build output data
        const outputData: ICommonObject = {}

        if (startInputType === 'chatInput') {
            const question = typeof input === 'string' ? input : input?.question || input?.__userInput || ''
            outputData.question = question
        }

        if (startInputType === 'formInput') {
            outputData.form = {
                title: nodeData.inputs?.formTitle,
                description: nodeData.inputs?.formDescription,
                inputs: nodeData.inputs?.formInputTypes
            }
            // Form data comes from input
            if (typeof input === 'object' && input?.form) {
                outputData.formData = input.form
            }
        }

        if (startEphemeralMemory) {
            outputData.ephemeralMemory = true
        }

        if (startPersistState) {
            outputData.persistState = true
        }

        // Build LangGraph messages array
        const messages: any[] = []
        if (startInputType === 'chatInput') {
            const content = typeof input === 'string' ? input : input?.question || input?.__userInput || ''
            if (content) {
                messages.push(new HumanMessage(content))
            }
        } else if (startInputType === 'formInput') {
            // For form input, create a message with the form data
            const formData = typeof input === 'object' ? input : { value: input }
            const content = `Form submission: ${JSON.stringify(formData, null, 2)}`
            messages.push(new HumanMessage(content))
        }

        // Build input data for UI display
        const inputData: ICommonObject = {}
        if (startInputType === 'chatInput') {
            inputData.question = typeof input === 'string' ? input : input?.question || input?.__userInput || ''
        }
        if (startInputType === 'formInput') {
            inputData.form = {
                title: nodeData.inputs?.formTitle,
                description: nodeData.inputs?.formDescription,
                inputs: nodeData.inputs?.formInputTypes
            }
        }

        // Extract form data for LangGraph state persistence (for $form.xxx variable resolution)
        const formDataForState = typeof input === 'object' && input?.form ? input.form : {}

        // Return LangGraph-compatible state update with additional fields for UI display
        return {
            messages,
            state: flowState,
            output: {
                ...outputData
            },
            __nodeMetadata: tracker.finish(),
            // Form data for LangGraph state persistence (enables $form.xxx on resume)
            __formData: formDataForState,
            // Additional fields for UI Execution display (backwards compatible)
            input: inputData
        }
    }
}

module.exports = { nodeClass: Start_Agentflow }
