import { describe, it, expect, vi } from 'vitest'
import { buildNodeInput, resolveVariables } from '../../../src/utils/langgraph/nodes/nodeFactory'
import { AgentStateType } from '../../../src/utils/langgraph/state/annotation'
import { HumanMessage, AIMessage } from '@langchain/core/messages'
import { IReactFlowNode } from '../../../src/Interface'

// Mock the logger
vi.mock('../../../src/utils/logger', () => ({
    default: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    }
}))

export function nodeFactoryTest() {
    describe('nodeFactory', () => {
        describe('buildNodeInput', () => {
            const createMockNode = (name: string): IReactFlowNode =>
                ({
                    id: `${name}_0`,
                    type: 'agentFlow',
                    position: { x: 0, y: 0 },
                    data: {
                        name,
                        type: name.replace(/Agentflow/, ''),
                        label: name
                    }
                }) as IReactFlowNode

            describe('Start node handling', () => {
                it('should return object with question and state for startAgentflow node', () => {
                    const state = {
                        messages: [],
                        state: { existingKey: 'existingValue' },
                        output: null,
                        __userInput: 'Another user question',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('startAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input).toEqual({
                        question: 'Another user question',
                        __userInput: 'Another user question',
                        state: { existingKey: 'existingValue' }
                    })
                })

                it('should return empty question and empty state if __userInput is undefined', () => {
                    const state = {
                        messages: [],
                        state: {},
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('startAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input).toEqual({
                        question: '',
                        __userInput: '',
                        state: {}
                    })
                })

                it('should pass state with overrideConfig.startState values for merging', () => {
                    const state = {
                        messages: [],
                        state: { test: '2', otherKey: 'value' },
                        output: null,
                        __userInput: 'Hello',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('startAgentflow')
                    const input = buildNodeInput(state, node)

                    // The state should be passed to the Start node so it can merge with its config
                    expect(input.state).toEqual({ test: '2', otherKey: 'value' })
                    expect(input.question).toBe('Hello')
                })
            })

            describe('Regular node handling', () => {
                it('should return full state object for non-start nodes', () => {
                    const messages = [new HumanMessage('Hello'), new AIMessage('Hi there!')]
                    const state = {
                        messages,
                        state: { customKey: 'customValue' },
                        output: { result: 'previous' },
                        __userInput: 'User question',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('llmAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input).toEqual({
                        messages,
                        state: { customKey: 'customValue' },
                        __userInput: 'User question'
                    })
                })

                it('should include messages array', () => {
                    const messages = [new HumanMessage('Test message')]
                    const state = {
                        messages,
                        state: {},
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('agentAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.messages).toEqual(messages)
                    expect(input.messages.length).toBe(1)
                })

                it('should include workflow state', () => {
                    const state = {
                        messages: [],
                        state: {
                            userName: 'John',
                            sessionData: { count: 5 }
                        },
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('conditionAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.state.userName).toBe('John')
                    expect(input.state.sessionData.count).toBe(5)
                })

                it('should preserve __userInput in input for regular nodes', () => {
                    const state = {
                        messages: [],
                        state: {},
                        output: null,
                        __userInput: 'Original question',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('humanInputAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.__userInput).toBe('Original question')
                })
            })

            describe('Edge cases', () => {
                it('should handle empty state', () => {
                    const state = {
                        messages: [],
                        state: {},
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('directReplyAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.messages).toEqual([])
                    expect(input.state).toEqual({})
                })

                it('should work with different Agentflow node types', () => {
                    const state = {
                        messages: [],
                        state: { key: 'value' },
                        output: null,
                        __userInput: 'test',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const nodeTypes = [
                        'llmAgentflow',
                        'agentAgentflow',
                        'conditionAgentflow',
                        'conditionAgentAgentflow',
                        'humanInputAgentflow',
                        'directReplyAgentflow',
                        'httpAgentflow',
                        'customFunctionAgentflow',
                        'retrieverAgentflow',
                        'toolAgentflow',
                        'loopAgentflow',
                        'iterationAgentflow',
                        'finishDialogAgentflow'
                    ]

                    for (const nodeName of nodeTypes) {
                        const node = createMockNode(nodeName)
                        const input = buildNodeInput(state, node)

                        expect(input.messages).toBeDefined()
                        expect(input.state).toBeDefined()
                    }
                })

            })

            describe('ExecuteFlow node handling', () => {
                it('should pass full state to ExecuteFlow nodes', () => {
                    const state = {
                        messages: [new HumanMessage('Parent input')],
                        state: { parentKey: 'parentValue' },
                        output: null,
                        __userInput: 'Execute subflow',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('executeFlowAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.messages).toBeDefined()
                    expect(input.state.parentKey).toBe('parentValue')
                    expect(input.__userInput).toBe('Execute subflow')
                })
            })

            describe('UnbluBotStart node handling', () => {
                it('should return object with question and state for unbluBotStartAgentflow node', () => {
                    const state = {
                        messages: [],
                        state: { conversation_state: 'active' },
                        output: null,
                        __userInput: 'Unblu user message',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('unbluBotStartAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input).toEqual({
                        question: 'Unblu user message',
                        __userInput: 'Unblu user message',
                        state: { conversation_state: 'active' }
                    })
                })
            })
        })

        describe('resolveVariables', () => {
            describe('$flow.state variables', () => {
                it('should resolve $flow.state.xxx to the state value', () => {
                    const value = '{{ $flow.state.conversation_state }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: { conversation_state: 'active' } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('active')
                })

                it('should resolve $flow.state.xxx to empty string when value is empty', () => {
                    const value = '{{ $flow.state.conversation_state }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: { conversation_state: '' } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('')
                })

                it('should NOT resolve when state key does not exist', () => {
                    const value = '{{ $flow.state.nonexistent_key }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: { conversation_state: 'active' } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    // Variable should NOT be resolved if key doesn't exist
                    expect(result).toBe('{{ $flow.state.nonexistent_key }}')
                })

                it('should resolve multiple state variables in same string', () => {
                    const value = 'Hello {{ $flow.state.firstName }}, state: {{ $flow.state.conversation_state }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        state: {
                            conversation_state: 'active',
                            firstName: 'Max'
                        }
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Hello Max, state: active')
                })

                it('should resolve all Unblu state variables', () => {
                    const value = 'Locale: {{ $flow.state.conversation_locale }}, Name: {{ $flow.state.conversation_contextPerson_firstName }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        state: {
                            conversation_state: 'active',
                            conversation_locale: 'de-DE',
                            conversation_contextPerson_firstName: 'Max'
                        }
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Locale: de-DE, Name: Max')
                })

                it('should handle flowConfig being undefined', () => {
                    const value = '{{ $flow.state.conversation_state }}'
                    const nodeOutputs = {}

                    const result = resolveVariables(value, nodeOutputs, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    // Variable should NOT be resolved if flowConfig is undefined
                    expect(result).toBe('{{ $flow.state.conversation_state }}')
                })

                it('should handle empty flowConfig.state object', () => {
                    const value = '{{ $flow.state.conversation_state }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    // Variable should NOT be resolved if key doesn't exist in empty state
                    expect(result).toBe('{{ $flow.state.conversation_state }}')
                })

                it('should resolve state variables with initial empty string values (Unblu initial state)', () => {
                    const value = 'State: {{ $flow.state.conversation_state }}'
                    const nodeOutputs = {}
                    // Simulate Unblu initial state where all values are empty strings
                    const flowConfig = {
                        state: {
                            conversation_state: '',
                            conversation_locale: '',
                            conversation_contextPerson_firstName: ''
                        }
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    // Should resolve to empty string, not the literal template
                    expect(result).toBe('State: ')
                })

                it('should handle nested state paths', () => {
                    const value = '{{ $flow.state.nested.deep.value }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        state: {
                            nested: {
                                deep: {
                                    value: 'nested-value'
                                }
                            }
                        }
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('nested-value')
                })

                it('should stringify objects in state', () => {
                    const value = '{{ $flow.state.userData }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        state: {
                            userData: { name: 'Max', age: 30 }
                        }
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{"name":"Max","age":30}')
                })

                it('should stringify arrays in state', () => {
                    const value = '{{ $flow.state.items }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        state: {
                            items: ['a', 'b', 'c']
                        }
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('["a","b","c"]')
                })
            })

            describe('$flow.xxx variables (chatId, sessionId, etc.)', () => {
                it('should resolve $flow.chatId to the chat ID', () => {
                    const value = 'Chat: {{ $flow.chatId }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        chatId: 'chat-123',
                        sessionId: 'session-456',
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Chat: chat-123')
                })

                it('should resolve $flow.sessionId to the session ID', () => {
                    const value = 'Session: {{ $flow.sessionId }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        chatId: 'chat-123',
                        sessionId: 'session-456',
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Session: session-456')
                })

                it('should resolve $flow.chatflowId to the chatflow ID', () => {
                    const value = 'Flow: {{ $flow.chatflowId }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        chatflowId: 'flow-789',
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Flow: flow-789')
                })

                it('should resolve $flow.apiMessageId to the API message ID', () => {
                    const value = 'Message: {{ $flow.apiMessageId }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        apiMessageId: 'msg-abc',
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Message: msg-abc')
                })

                it('should resolve multiple $flow.xxx variables', () => {
                    const value = 'Chat: {{ $flow.chatId }}, Session: {{ $flow.sessionId }}, Flow: {{ $flow.chatflowId }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        chatId: 'chat-123',
                        sessionId: 'session-456',
                        chatflowId: 'flow-789',
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Chat: chat-123, Session: session-456, Flow: flow-789')
                })

                it('should NOT resolve $flow.xxx when property does not exist', () => {
                    const value = '{{ $flow.nonexistent }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        chatId: 'chat-123',
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ $flow.nonexistent }}')
                })

                it('should resolve $flow.xxx and $flow.state.xxx together', () => {
                    const value = 'Chat: {{ $flow.chatId }}, User: {{ $flow.state.userName }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        chatId: 'chat-123',
                        state: { userName: 'Max' }
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Chat: chat-123, User: Max')
                })

                it('should resolve $flow.overrideConfig.xxx', () => {
                    const value = 'Model: {{ $flow.overrideConfig.modelName }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        overrideConfig: { modelName: 'gpt-4', temperature: 0.7 },
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Model: gpt-4')
                })

                it('should resolve $flow.chatflowid (legacy lowercase)', () => {
                    const value = 'Flow: {{ $flow.chatflowid }}'
                    const nodeOutputs = {}
                    const flowConfig = {
                        chatflowid: 'flow-123',
                        chatflowId: 'flow-123',
                        state: {}
                    }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Flow: flow-123')
                })
            })

            describe('question variable', () => {
                it('should resolve question to the user question', () => {
                    const value = 'User asked: {{ question }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const question = 'What is the weather?'

                    const result = resolveVariables(value, nodeOutputs, flowConfig, question, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('User asked: What is the weather?')
                })

                it('should NOT resolve question when question is undefined', () => {
                    const value = '{{ question }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ question }}')
                })
            })

            describe('$vars variables', () => {
                it('should resolve $vars.xxx to the global variable value', () => {
                    const value = '{{ $vars.API_KEY }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const globalVars = { API_KEY: 'secret-key-123' }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, globalVars, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('secret-key-123')
                })

                it('should NOT resolve when global variable does not exist', () => {
                    const value = '{{ $vars.NONEXISTENT }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const globalVars = { API_KEY: 'secret-key-123' }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, globalVars, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ $vars.NONEXISTENT }}')
                })

                it('should resolve multiple global variables', () => {
                    const value = 'Key: {{ $vars.API_KEY }}, Env: {{ $vars.ENVIRONMENT }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const globalVars = { API_KEY: 'secret-key', ENVIRONMENT: 'production' }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, globalVars, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Key: secret-key, Env: production')
                })
            })

            describe('chat_history variable', () => {
                it('should resolve chat_history to the chat history text', () => {
                    const value = 'History: {{ chat_history }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const chatHistory = 'User: Hello\nAI: Hi there!'

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, chatHistory, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('History: User: Hello\nAI: Hi there!')
                })

                it('should resolve chat_history to empty string when chat history is empty (first message)', () => {
                    const value = '{{ chat_history }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const chatHistory = '' // Empty string for first message

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, chatHistory, undefined, undefined, undefined, undefined, undefined)

                    // Should resolve to empty string, which allows isEmpty condition to work
                    expect(result).toBe('')
                })

                it('should NOT resolve chat_history when undefined', () => {
                    const value = '{{ chat_history }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ chat_history }}')
                })
            })

            describe('file_attachment variable', () => {
                it('should resolve file_attachment to the uploaded file content', () => {
                    const value = 'File content: {{ file_attachment }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const fileAttachment = "<doc name='document.pdf'>This is the file content</doc>"

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, fileAttachment, undefined, undefined, undefined, undefined)

                    expect(result).toBe("File content: <doc name='document.pdf'>This is the file content</doc>")
                })

                it('should NOT resolve file_attachment when content is undefined', () => {
                    const value = '{{ file_attachment }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ file_attachment }}')
                })

                it('should handle multiple file attachments in XML format', () => {
                    const value = 'Files: {{ file_attachment }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const fileAttachment = "<doc name='file1.txt'>Content 1</doc>\n\n<doc name='file2.txt'>Content 2</doc>\n\n"

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, fileAttachment, undefined, undefined, undefined, undefined)

                    expect(result).toBe("Files: <doc name='file1.txt'>Content 1</doc>\n\n<doc name='file2.txt'>Content 2</doc>\n\n")
                })
            })

            describe('$form.xxx variables', () => {
                it('should resolve $form.xxx to the form field value', () => {
                    const value = 'Name: {{ $form.firstName }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const formData = { firstName: 'Max', lastName: 'Mustermann' }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, formData, undefined, undefined, undefined)

                    expect(result).toBe('Name: Max')
                })

                it('should resolve nested form fields', () => {
                    const value = '{{ $form.user.name }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const formData = { user: { name: 'Max', email: 'max@example.com' } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, formData, undefined, undefined, undefined)

                    expect(result).toBe('Max')
                })

                it('should NOT resolve when form field does not exist', () => {
                    const value = '{{ $form.nonexistent }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const formData = { firstName: 'Max' }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, formData, undefined, undefined, undefined)

                    expect(result).toBe('{{ $form.nonexistent }}')
                })

                it('should stringify objects in form data', () => {
                    const value = '{{ $form.userData }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const formData = { userData: { name: 'Max', age: 30 } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, formData, undefined, undefined, undefined)

                    expect(result).toBe('{"name":"Max","age":30}')
                })

                it('should resolve multiple form fields', () => {
                    const value = '{{ $form.firstName }} {{ $form.lastName }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const formData = { firstName: 'Max', lastName: 'Mustermann' }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, formData, undefined, undefined, undefined)

                    expect(result).toBe('Max Mustermann')
                })
            })

            describe('runtime_messages_length variable', () => {
                it('should resolve runtime_messages_length to message count', () => {
                    const value = 'Messages: {{ runtime_messages_length }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const runtimeMessagesLength = 10

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, runtimeMessagesLength, undefined, undefined)

                    expect(result).toBe('Messages: 10')
                })

                it('should resolve runtime_messages_length to 0', () => {
                    const value = '{{ runtime_messages_length }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, 0, undefined, undefined)

                    expect(result).toBe('0')
                })

                it('should NOT resolve when runtimeMessagesLength is undefined', () => {
                    const value = '{{ runtime_messages_length }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ runtime_messages_length }}')
                })
            })

            describe('loop_count variable', () => {
                it('should resolve loop_count to current iteration', () => {
                    const value = 'Iteration: {{ loop_count }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const loopCount = 3

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, loopCount, undefined)

                    expect(result).toBe('Iteration: 3')
                })

                it('should resolve loop_count to 0 for first iteration', () => {
                    const value = '{{ loop_count }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, 0, undefined)

                    expect(result).toBe('0')
                })

                it('should NOT resolve when loopCount is undefined', () => {
                    const value = '{{ loop_count }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ loop_count }}')
                })

                it('should use loop_count in conditional logic string', () => {
                    const value = 'Loop {{ loop_count }} of 5'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, 2, undefined)

                    expect(result).toBe('Loop 2 of 5')
                })
            })

            describe('current_date_time variable', () => {
                it('should resolve current_date_time to ISO date string', () => {
                    const value = 'Time: {{ current_date_time }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    // Check that it starts with expected format (YYYY-MM-DD)
                    expect(result).toMatch(/^Time: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
                })

                it('should resolve current_date_time alone', () => {
                    const value = '{{ current_date_time }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    // Check that it's a valid ISO date string
                    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
                    expect(new Date(result).toISOString()).toBe(result)
                })
            })

            describe('$iteration variable', () => {
                it('should resolve $iteration to the entire iteration value (string)', () => {
                    const value = 'Current: {{ $iteration }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const iterationContext = { value: 'item-1', index: 0 }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, iterationContext)

                    expect(result).toBe('Current: item-1')
                })

                it('should resolve $iteration to stringified object', () => {
                    const value = '{{ $iteration }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const iterationContext = { value: { name: 'Test', count: 5 }, index: 0 }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, iterationContext)

                    expect(result).toBe('{"name":"Test","count":5}')
                })

                it('should resolve $iteration.xxx to specific path in object', () => {
                    const value = 'Name: {{ $iteration.name }}, Count: {{ $iteration.count }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const iterationContext = { value: { name: 'Test', count: 5 }, index: 0 }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, iterationContext)

                    expect(result).toBe('Name: Test, Count: 5')
                })

                it('should resolve nested $iteration paths', () => {
                    const value = '{{ $iteration.user.name }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const iterationContext = { value: { user: { name: 'Max', email: 'max@test.com' } }, index: 0 }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, iterationContext)

                    expect(result).toBe('Max')
                })

                it('should NOT resolve $iteration when iterationContext is undefined', () => {
                    const value = '{{ $iteration }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('{{ $iteration }}')
                })

                it('should stringify arrays in iteration value', () => {
                    const value = '{{ $iteration.items }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const iterationContext = { value: { items: ['a', 'b', 'c'] }, index: 0 }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, iterationContext)

                    expect(result).toBe('["a","b","c"]')
                })
            })

            describe('mixed variables', () => {
                it('should resolve both node outputs and state variables', () => {
                    const value = 'Node output: {{ node1 }}, State: {{ $flow.state.name }}'
                    const nodeOutputs = {
                        node1: { output: { content: 'result1' } }
                    }
                    const flowConfig = { state: { name: 'Max' } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Node output: result1, State: Max')
                })

                it('should resolve state, question, and node outputs together', () => {
                    const value = 'Q: {{ question }}, Name: {{ $flow.state.name }}, From: {{ node1 }}'
                    const nodeOutputs = {
                        node1: { output: { content: 'previous-result' } }
                    }
                    const flowConfig = { state: { name: 'Max' } }
                    const question = 'How are you?'

                    const result = resolveVariables(value, nodeOutputs, flowConfig, question, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toBe('Q: How are you?, Name: Max, From: previous-result')
                })

                it('should resolve all variable types together', () => {
                    const value = '{{ question }} - {{ $flow.state.user }} - {{ $vars.ENV }} - {{ chat_history }} - {{ file_attachment }} - {{ $form.name }} - {{ runtime_messages_length }} - {{ loop_count }}'
                    const nodeOutputs = {}
                    const flowConfig = { state: { user: 'Max' } }
                    const globalVars = { ENV: 'prod' }
                    const chatHistory = 'history'
                    const fileAttachment = 'file-content'
                    const formData = { name: 'FormUser' }
                    const runtimeMessagesLength = 5
                    const loopCount = 2
                    const iterationContext = { value: 'iter-value', index: 0 }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, 'Hello?', globalVars, chatHistory, fileAttachment, formData, runtimeMessagesLength, loopCount, iterationContext)

                    expect(result).toBe('Hello? - Max - prod - history - file-content - FormUser - 5 - 2')
                })
            })

            describe('object and array handling', () => {
                it('should resolve variables in nested objects', () => {
                    const value = {
                        message: '{{ $flow.state.greeting }}',
                        nested: {
                            value: '{{ $flow.state.name }}'
                        }
                    }
                    const nodeOutputs = {}
                    const flowConfig = { state: { greeting: 'Hello', name: 'Max' } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toEqual({
                        message: 'Hello',
                        nested: {
                            value: 'Max'
                        }
                    })
                })

                it('should resolve variables in arrays', () => {
                    const value = ['{{ $flow.state.item1 }}', '{{ $flow.state.item2 }}']
                    const nodeOutputs = {}
                    const flowConfig = { state: { item1: 'first', item2: 'second' } }

                    const result = resolveVariables(value, nodeOutputs, flowConfig, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined)

                    expect(result).toEqual(['first', 'second'])
                })
            })

            describe('Workflow simulation: Condition node with chat_history isEmpty check', () => {
                /**
                 * This test simulates the LangGraph workflow:
                 * Start Node → Condition Node (checking if chat_history isEmpty)
                 *
                 * Bug: On first message, isEmpty(chat_history) should return true,
                 * but it returns false.
                 */

                it('should resolve chat_history in Condition node conditions array (first message - empty)', () => {
                    // Simulate Condition node's inputs.conditions structure
                    // This is how the UI sends the condition configuration
                    const conditionInputs = {
                        conditions: [
                            {
                                type: 'string',
                                value1: '{{ chat_history }}',
                                operation: 'isEmpty',
                                value2: ''
                            }
                        ]
                    }

                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const chatHistory = '' // Empty string for first message (no past chat history)

                    // Resolve variables in the conditions
                    const resolvedInputs = resolveVariables(
                        conditionInputs,
                        nodeOutputs,
                        flowConfig,
                        undefined,
                        undefined,
                        chatHistory,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined
                    )

                    // After resolution, value1 should be empty string
                    expect(resolvedInputs.conditions[0].value1).toBe('')

                    // Simulate Condition node's isEmpty check
                    const value1 = resolvedInputs.conditions[0].value1
                    const isEmpty = [undefined, null, ''].includes(value1 as string)
                    expect(isEmpty).toBe(true)
                })

                it('should resolve chat_history in Condition node conditions array (with history)', () => {
                    const conditionInputs = {
                        conditions: [
                            {
                                type: 'string',
                                value1: '{{ chat_history }}',
                                operation: 'isEmpty',
                                value2: ''
                            }
                        ]
                    }

                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const chatHistory = 'Human: Hello\nAssistant: Hi there!' // Has chat history

                    const resolvedInputs = resolveVariables(
                        conditionInputs,
                        nodeOutputs,
                        flowConfig,
                        undefined,
                        undefined,
                        chatHistory,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined
                    )

                    // After resolution, value1 should contain the chat history
                    expect(resolvedInputs.conditions[0].value1).toBe('Human: Hello\nAssistant: Hi there!')

                    // isEmpty should return false when there's history
                    const value1 = resolvedInputs.conditions[0].value1
                    const isEmpty = [undefined, null, ''].includes(value1 as string)
                    expect(isEmpty).toBe(false)
                })

                it('should NOT resolve chat_history when chatHistory parameter is undefined', () => {
                    const conditionInputs = {
                        conditions: [
                            {
                                type: 'string',
                                value1: '{{ chat_history }}',
                                operation: 'isEmpty',
                                value2: ''
                            }
                        ]
                    }

                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    // chatHistory is undefined - this simulates missing runtime data

                    const resolvedInputs = resolveVariables(
                        conditionInputs,
                        nodeOutputs,
                        flowConfig,
                        undefined,
                        undefined,
                        undefined, // chatHistory is undefined!
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined
                    )

                    // Variable should NOT be resolved - stays as {{ chat_history }}
                    expect(resolvedInputs.conditions[0].value1).toBe('{{ chat_history }}')

                    // isEmpty would return FALSE for unresolved variable!
                    // This is the bug scenario
                    const value1 = resolvedInputs.conditions[0].value1
                    const isEmpty = [undefined, null, ''].includes(value1 as string)
                    expect(isEmpty).toBe(false) // BUG: isEmpty returns false for "{{ chat_history }}"
                })

                it('should resolve multiple variables in Condition node', () => {
                    const conditionInputs = {
                        conditions: [
                            {
                                type: 'string',
                                value1: '{{ chat_history }}',
                                operation: 'isEmpty',
                                value2: ''
                            },
                            {
                                type: 'string',
                                value1: '{{ question }}',
                                operation: 'contains',
                                value2: 'help'
                            }
                        ]
                    }

                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const chatHistory = ''
                    const question = 'Can you help me?'

                    const resolvedInputs = resolveVariables(
                        conditionInputs,
                        nodeOutputs,
                        flowConfig,
                        question,
                        undefined,
                        chatHistory,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined
                    )

                    expect(resolvedInputs.conditions[0].value1).toBe('')
                    expect(resolvedInputs.conditions[1].value1).toBe('Can you help me?')
                })

                it('should handle conditions as JSON string (how UI might store it)', () => {
                    // UI might store conditions as JSON string
                    const conditionInputs = {
                        conditions: JSON.stringify([
                            {
                                type: 'string',
                                value1: '{{ chat_history }}',
                                operation: 'isEmpty',
                                value2: ''
                            }
                        ])
                    }

                    const nodeOutputs = {}
                    const flowConfig = { state: {} }
                    const chatHistory = '' // Empty for first message

                    const resolvedInputs = resolveVariables(
                        conditionInputs,
                        nodeOutputs,
                        flowConfig,
                        undefined,
                        undefined,
                        chatHistory,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined
                    )

                    // The JSON string should have the variable resolved within it
                    const parsedConditions = JSON.parse(resolvedInputs.conditions)
                    expect(parsedConditions[0].value1).toBe('')

                    // Verify isEmpty works on the resolved value
                    const value1 = parsedConditions[0].value1
                    const isEmpty = [undefined, null, ''].includes(value1 as string)
                    expect(isEmpty).toBe(true)
                })

                it('should simulate full nodeFactory flow with LangGraph state defaults', () => {
                    // Simulate exactly what happens in nodeFactory.ts lines 581-583:
                    // const chatHistoryMessages = runtimeOptions.pastChatHistory || state.chatHistory || []
                    // const chatHistoryText = convertChatHistoryToText(chatHistoryMessages)

                    // Simulate state.chatHistory default from LangGraph Annotation (empty array)
                    const stateChatHistory: any[] = [] // Default from Annotation

                    // Simulate runtimeOptions.pastChatHistory (undefined when not passed)
                    const runtimeOptionsPastChatHistory = undefined

                    // This is what nodeFactory does:
                    const chatHistoryMessages = runtimeOptionsPastChatHistory || stateChatHistory || []
                    expect(chatHistoryMessages).toEqual([])

                    // convertChatHistoryToText([]) should return ''
                    // (We can't import it here easily, so simulate its behavior)
                    const chatHistoryText = chatHistoryMessages
                        .map((msg: any) => {
                            if (!msg) return ''
                            const content = msg.message || msg.content
                            if (!content) return ''
                            return msg.type === 'apiMessage' ? `Assistant: ${content}` : `Human: ${content}`
                        })
                        .filter((m: string) => m !== '')
                        .join('\n')

                    expect(chatHistoryText).toBe('')

                    // Now use this in resolveVariables
                    const conditionInputs = {
                        conditions: [
                            {
                                type: 'string',
                                value1: '{{ chat_history }}',
                                operation: 'isEmpty',
                                value2: ''
                            }
                        ]
                    }

                    const resolvedInputs = resolveVariables(
                        conditionInputs,
                        {},
                        { state: {} },
                        undefined,
                        undefined,
                        chatHistoryText, // '' (empty string)
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined
                    )

                    // Variable should be resolved to empty string
                    expect(resolvedInputs.conditions[0].value1).toBe('')

                    // isEmpty should return true
                    const isEmpty = [undefined, null, ''].includes(resolvedInputs.conditions[0].value1 as string)
                    expect(isEmpty).toBe(true)
                })
            })

            describe('Subworkflow variable resolution (ExecuteFlow)', () => {
                /**
                 * These tests verify that variables from parent workflow are correctly
                 * resolved in subworkflows executed via ExecuteFlow node.
                 *
                 * When a subworkflow is executed:
                 * 1. Parent state is passed to the subworkflow
                 * 2. __userInput (question) can be customized via executeFlowInput
                 * 3. Runtime options (chatHistory, etc.) are passed through
                 * 4. Subworkflow has its own nodeOutputs (parent node outputs are NOT available)
                 */

                describe('parent state variables in subworkflow', () => {
                    it('should resolve $flow.state variables inherited from parent', () => {
                        // Parent workflow sets state variables
                        const parentState = {
                            conversation_state: 'active',
                            userName: 'Max',
                            sessionCount: 5
                        }

                        // In subworkflow, these state variables are available
                        const subworkflowInput = '{{ $flow.state.userName }}: {{ $flow.state.conversation_state }}'
                        const flowConfig = { state: parentState }

                        const result = resolveVariables(
                            subworkflowInput,
                            {}, // subworkflow starts with empty nodeOutputs
                            flowConfig,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('Max: active')
                    })

                    it('should resolve nested state objects from parent', () => {
                        const parentState = {
                            user: {
                                profile: {
                                    name: 'Max',
                                    email: 'max@example.com'
                                }
                            }
                        }

                        const subworkflowInput = 'User: {{ $flow.state.user.profile.name }}'
                        const flowConfig = { state: parentState }

                        const result = resolveVariables(
                            subworkflowInput,
                            {},
                            flowConfig,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('User: Max')
                    })

                    it('should handle state variables not set by parent (undefined)', () => {
                        // Parent only sets some state variables
                        const parentState = {
                            userName: 'Max'
                        }

                        // Subworkflow tries to use a variable not set by parent
                        const subworkflowInput = '{{ $flow.state.notSetByParent }}'
                        const flowConfig = { state: parentState }

                        const result = resolveVariables(
                            subworkflowInput,
                            {},
                            flowConfig,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        // Variable should NOT be resolved (stays as placeholder)
                        expect(result).toBe('{{ $flow.state.notSetByParent }}')
                    })
                })

                describe('question variable in subworkflow', () => {
                    it('should resolve question variable from parent __userInput', () => {
                        // Parent's __userInput is passed as question to subworkflow
                        const question = 'What is the weather today?'
                        const subworkflowInput = 'User asked: {{ question }}'

                        const result = resolveVariables(
                            subworkflowInput,
                            {},
                            { state: {} },
                            question,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('User asked: What is the weather today?')
                    })

                    it('should resolve custom question from ExecuteFlow executeFlowInput', () => {
                        // ExecuteFlow can customize the question via executeFlowInput
                        // The {{ state.xxx }} syntax is used in ExecuteFlow (different from $flow.state)
                        const parentState = { userQuestion: 'How do I reset my password?' }
                        const customQuestion = parentState.userQuestion // ExecuteFlow resolves this

                        const subworkflowInput = 'Processing: {{ question }}'

                        const result = resolveVariables(
                            subworkflowInput,
                            {},
                            { state: {} },
                            customQuestion,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('Processing: How do I reset my password?')
                    })
                })

                describe('chat_history in subworkflow', () => {
                    it('should resolve chat_history passed from parent runtime options', () => {
                        // Parent's chat history is passed via runtime options
                        const chatHistory = 'Human: Hello\nAssistant: Hi there!'
                        const subworkflowInput = 'Previous: {{ chat_history }}'

                        const result = resolveVariables(
                            subworkflowInput,
                            {},
                            { state: {} },
                            undefined,
                            undefined,
                            chatHistory,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('Previous: Human: Hello\nAssistant: Hi there!')
                    })

                    it('should resolve to empty when parent has no chat history', () => {
                        const chatHistory = '' // Empty - first message
                        const subworkflowInput = '{{ chat_history }}'

                        const result = resolveVariables(
                            subworkflowInput,
                            {},
                            { state: {} },
                            undefined,
                            undefined,
                            chatHistory,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('')
                    })
                })

                describe('global variables ($vars) in subworkflow', () => {
                    it('should resolve $vars from parent context', () => {
                        // Global variables are passed through to subworkflow
                        const globalVars = {
                            API_URL: 'https://api.example.com',
                            DEBUG_MODE: 'true'
                        }

                        const subworkflowInput = 'API: {{ $vars.API_URL }}'

                        const result = resolveVariables(
                            subworkflowInput,
                            {},
                            { state: {} },
                            undefined,
                            globalVars,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('API: https://api.example.com')
                    })
                })

                describe('nodeOutputs isolation in subworkflow', () => {
                    it('should NOT have access to parent node outputs in subworkflow', () => {
                        // Parent workflow has node outputs
                        const parentNodeOutputs = {
                            parentNode1: { output: { content: 'parent-result' } }
                        }

                        // Subworkflow starts with empty nodeOutputs
                        // It should NOT be able to reference parent node outputs
                        const subworkflowInput = '{{ parentNode1 }}'

                        // In subworkflow context, nodeOutputs is empty
                        const subworkflowNodeOutputs = {}

                        const result = resolveVariables(
                            subworkflowInput,
                            subworkflowNodeOutputs, // Empty - subworkflow has own nodeOutputs
                            { state: {} },
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        // Variable should NOT be resolved (parent node output not available)
                        expect(result).toBe('{{ parentNode1 }}')
                    })

                    it('should resolve node outputs from within the subworkflow', () => {
                        // Subworkflow builds its own nodeOutputs as nodes execute
                        const subworkflowNodeOutputs = {
                            subNode1: { output: { content: 'subworkflow-result' } },
                            subNode2: { output: { content: 'another-result' } }
                        }

                        const subworkflowInput = 'From sub: {{ subNode1 }}'

                        const result = resolveVariables(
                            subworkflowInput,
                            subworkflowNodeOutputs,
                            { state: {} },
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('From sub: subworkflow-result')
                    })
                })

                describe('complex subworkflow scenarios', () => {
                    it('should resolve multiple variable types in subworkflow context', () => {
                        // Simulate full subworkflow context
                        const parentState = {
                            conversationId: 'conv-123',
                            stage: 'processing'
                        }
                        const question = 'Help me with my order'
                        const chatHistory = 'Human: I need help\nAssistant: Sure!'
                        const globalVars = { SUPPORT_EMAIL: 'support@example.com' }
                        const subworkflowNodeOutputs = {
                            classifierNode: { output: { content: 'order-inquiry' } }
                        }

                        const subworkflowInput =
                            'Conv: {{ $flow.state.conversationId }}, ' +
                            'Q: {{ question }}, ' +
                            'History: {{ chat_history }}, ' +
                            'Type: {{ classifierNode }}, ' +
                            'Contact: {{ $vars.SUPPORT_EMAIL }}'

                        const result = resolveVariables(
                            subworkflowInput,
                            subworkflowNodeOutputs,
                            { state: parentState },
                            question,
                            globalVars,
                            chatHistory,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe(
                            'Conv: conv-123, Q: Help me with my order, History: Human: I need help\nAssistant: Sure!, Type: order-inquiry, Contact: support@example.com'
                        )
                    })

                    it('should handle subworkflow state updates that override parent state', () => {
                        // Parent state
                        const parentState = {
                            counter: 0,
                            sharedValue: 'from-parent'
                        }

                        // Subworkflow can update state, which would override parent values
                        // (In actual execution, state merges happen via LangGraph)
                        const updatedState = {
                            ...parentState,
                            counter: 5, // Updated by subworkflow
                            newValue: 'from-subworkflow'
                        }

                        const input = 'Counter: {{ $flow.state.counter }}, New: {{ $flow.state.newValue }}'
                        const flowConfig = { state: updatedState }

                        const result = resolveVariables(
                            input,
                            {},
                            flowConfig,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result).toBe('Counter: 5, New: from-subworkflow')
                    })

                    it('should resolve Condition node variables in subworkflow', () => {
                        // Subworkflow uses Condition node with parent state
                        const parentState = {
                            userType: 'premium',
                            isActive: true
                        }

                        const conditionInputs = {
                            conditions: [
                                {
                                    type: 'string',
                                    value1: '{{ $flow.state.userType }}',
                                    operation: 'equals',
                                    value2: 'premium'
                                }
                            ]
                        }

                        const result = resolveVariables(
                            conditionInputs,
                            {},
                            { state: parentState },
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined
                        )

                        expect(result.conditions[0].value1).toBe('premium')
                    })
                })
            })
        })
    })
}
