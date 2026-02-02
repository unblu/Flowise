import { ICommonObject, INode, INodeData, INodeParams } from '../../../src/Interface'
import { HumanMessage } from '@langchain/core/messages'
import { createNodeMetadataTracker } from '../nodeMetadata'

/**
 * Unblu Bot Start Node
 *
 * A specialized start node for Unblu integrations that automatically includes
 * predefined flow state variables for conversation context and enables
 * state persistence by default.
 */
class UnbluBotStart_Agentflow implements INode {
    label: string
    name: string
    version: number
    description: string
    type: string
    icon: string
    category: string
    color: string
    hideInput: boolean
    baseClasses: string[]
    documentation?: string
    credential: INodeParams
    inputs: INodeParams[]

    // Predefined Unblu flow state variables
    static readonly UNBLU_STATE_VARIABLES = [
        // Conversation base info
        { key: 'conversation_id', value: '' },
        { key: 'conversation_state', value: '' },
        { key: 'conversation_contextPersonId', value: '' },
        { key: 'conversation_assigneePersonId', value: '' },
        { key: 'conversation_recipient_type', value: '' },
        { key: 'conversation_recipient_Id', value: '' },
        { key: 'conversation_recipient_displayName', value: '' },
        { key: 'conversation_startingType', value: '' },
        { key: 'conversation_topic', value: '' },
        { key: 'conversation_visitorData', value: '' },
        { key: 'conversation_sourceId', value: '' },
        { key: 'conversation_locale', value: '' },
        // Context Person
        { key: 'conversation_contextPerson_id', value: '' },
        { key: 'conversation_contextPerson_sourceId', value: '' },
        { key: 'conversation_contextPerson_firstName', value: '' },
        { key: 'conversation_contextPerson_lastName', value: '' },
        { key: 'conversation_contextPerson_displayName', value: '' },
        { key: 'conversation_contextPerson_type', value: '' },
        { key: 'conversation_contextPerson_email', value: '' },
        { key: 'conversation_contextPerson_sourceData', value: '' },
        // Assignee Person
        { key: 'conversation_assigneePerson_id', value: '' },
        { key: 'conversation_assigneePerson_sourceId', value: '' },
        { key: 'conversation_assigneePerson_displayNameForAgents', value: '' },
        { key: 'conversation_assigneePerson_displayNameForVisitors', value: '' },
        { key: 'conversation_assigneePerson_type', value: '' },
        { key: 'conversation_assigneePerson_email', value: '' },
        { key: 'conversation_assigneePerson_sourceData', value: '' }
    ]

    constructor() {
        this.label = 'Dialog Bot Start'
        this.name = 'unbluBotStartAgentflow'
        this.version = 1.0
        this.type = 'Start'
        this.category = 'Start nodes'
        this.description = 'Starting point for Dialog Bot agentflows with predefined conversation state'
        this.baseClasses = [this.type]
        this.color = '#00A3E0' // Unblu brand color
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
                description: 'Runtime state variables for the workflow (Unblu variables are pre-configured)',
                type: 'array',
                optional: true,
                default: UnbluBotStart_Agentflow.UNBLU_STATE_VARIABLES,
                array: [
                    {
                        label: 'Key',
                        name: 'key',
                        type: 'string',
                        placeholder: 'customVariable'
                    },
                    {
                        label: 'Value',
                        name: 'value',
                        type: 'string',
                        placeholder: 'defaultValue',
                        optional: true
                    }
                ]
            }
            // Note: Persist State is NOT exposed as an input because it's always enabled for Unblu Bot
        ]
    }

    /**
     * Get the predefined Unblu state variables
     */
    static getUnbluStateVariables(): Array<{ key: string; value: string }> {
        return [...UnbluBotStart_Agentflow.UNBLU_STATE_VARIABLES]
    }

    /**
     * LangGraph-compatible execution
     *
     * Returns a state update with:
     * - messages: LangChain BaseMessage[] for the conversation
     * - state: Initial flow state from configuration (including Unblu variables)
     * - output: Output data including form config, ephemeral memory flag, etc.
     *
     * Note: State persistence is ALWAYS enabled for Unblu Bot
     */
    async run(nodeData: INodeData, input: string | Record<string, any>, options: ICommonObject): Promise<any> {
        const tracker = createNodeMetadataTracker()

        const _additionalFlowState = nodeData.inputs?.startState as string
        const startInputType = nodeData.inputs?.startInputType as string
        const startEphemeralMemory = nodeData.inputs?.startEphemeralMemory as boolean

        // State persistence is ALWAYS enabled for Unblu Bot
        const startPersistState = true

        // Parse additional flow state configuration
        let additionalStateArray = []
        if (_additionalFlowState) {
            try {
                additionalStateArray = typeof _additionalFlowState === 'string' ? JSON.parse(_additionalFlowState) : _additionalFlowState
            } catch (error) {
                throw new Error('Invalid Additional Flow State')
            }
        }

        // Build initial state from Unblu predefined variables
        let flowState: Record<string, any> = {}
        for (const state of UnbluBotStart_Agentflow.UNBLU_STATE_VARIABLES) {
            flowState[state.key] = state.value
        }

        // Add additional state variables (can override Unblu defaults)
        for (const state of additionalStateArray) {
            flowState[state.key] = state.value
        }

        // Merge with persisted state (always enabled for Unblu Bot)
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

        // Always set persistState to true for Unblu Bot
        outputData.persistState = true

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

module.exports = { nodeClass: UnbluBotStart_Agentflow }
