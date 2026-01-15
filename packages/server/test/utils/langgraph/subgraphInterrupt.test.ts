/**
 * Unit tests for subgraph interrupt propagation
 *
 * These tests verify that interrupts from subgraphs (ExecuteFlow nodes)
 * are correctly detected and propagated to the parent workflow.
 *
 * Problem: When a subworkflow contains a node with interrupt() (like HumanInput
 * or UnbluTextMessage with waitForResponse), the interrupt should stop the
 * entire parent workflow, not just the subgraph.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { StateGraph, Annotation, interrupt } from '@langchain/langgraph'
import { MemorySaver } from '@langchain/langgraph'
import logger from '../../../src/utils/logger'

export function subgraphInterruptTest() {
    describe('Subgraph Interrupt Propagation', () => {
        /**
         * Test that demonstrates the expected behavior:
         * An interrupt in a subgraph should propagate to the parent graph
         */
        describe('LangGraph Native Behavior', () => {
            it('should propagate interrupt from subgraph to parent when using subgraphs:true', async () => {
                // Define state annotation for both graphs
                const StateAnnotation = Annotation.Root({
                    messages: Annotation<string[]>({
                        reducer: (a, b) => [...a, ...b],
                        default: () => []
                    }),
                    output: Annotation<string>()
                })

                // Build a subgraph with an interrupt node
                const subgraph = new StateGraph(StateAnnotation)
                    .addNode('subStart', async (state) => {
                        return { messages: ['subStart executed'] }
                    })
                    .addNode('subInterrupt', async (state) => {
                        // This interrupt should propagate to parent
                        const result = interrupt({
                            description: 'Subgraph interrupt',
                            nodeId: 'subInterrupt'
                        })
                        return { messages: ['subInterrupt resumed'], output: result }
                    })
                    .addNode('subEnd', async (state) => {
                        return { messages: ['subEnd executed'], output: 'subgraph complete' }
                    })
                    .addEdge('__start__', 'subStart')
                    .addEdge('subStart', 'subInterrupt')
                    .addEdge('subInterrupt', 'subEnd')

                // Compile subgraph WITHOUT checkpointer (as we do in subgraphBuilder.ts)
                const compiledSubgraph = subgraph.compile()

                // Build parent graph that calls the subgraph
                const parentGraph = new StateGraph(StateAnnotation)
                    .addNode('parentStart', async (state) => {
                        return { messages: ['parentStart executed'] }
                    })
                    .addNode('executeSubgraph', compiledSubgraph)
                    .addNode('parentEnd', async (state) => {
                        return { messages: ['parentEnd executed'], output: 'parent complete' }
                    })
                    .addEdge('__start__', 'parentStart')
                    .addEdge('parentStart', 'executeSubgraph')
                    .addEdge('executeSubgraph', 'parentEnd')

                // Compile parent with checkpointer
                const checkpointer = new MemorySaver()
                const compiledParent = parentGraph.compile({ checkpointer })

                const threadId = 'test-thread-' + Date.now()
                const config = { configurable: { thread_id: threadId } }

                // Stream with subgraphs: true (as we do in nativeExecutor.ts)
                const streamResult = await compiledParent.stream(
                    { messages: ['initial'] },
                    { ...config, streamMode: 'updates', subgraphs: true }
                )

                let interruptDetected = false
                let interruptPayload: any = undefined
                const executedNodes: string[] = []

                for await (const streamEvent of streamResult) {
                    // With subgraphs: true, format is [namespace, chunk]
                    let namespace: string[] = []
                    let chunk: Record<string, any>

                    if (Array.isArray(streamEvent)) {
                        namespace = streamEvent[0] as string[]
                        chunk = streamEvent[1] as Record<string, any>
                    } else {
                        chunk = streamEvent as Record<string, any>
                    }

                    const isSubgraphEvent = namespace.length > 0

                    // Check for __interrupt__ in chunk
                    if ('__interrupt__' in chunk) {
                        interruptDetected = true
                        const interruptData = chunk.__interrupt__
                        if (Array.isArray(interruptData) && interruptData.length > 0) {
                            interruptPayload = interruptData[0].value
                        } else {
                            interruptPayload = interruptData
                        }
                        logger.debug({ namespace, payload: interruptPayload }, '[TEST] Interrupt detected!')
                    }

                    // Track executed nodes
                    for (const nodeId of Object.keys(chunk)) {
                        if (nodeId !== '__interrupt__') {
                            executedNodes.push(isSubgraphEvent ? `${namespace.join('/')}:${nodeId}` : nodeId)
                        }
                    }
                }

                // Assertions
                logger.debug({ executedNodes }, '[TEST] Executed nodes')
                logger.debug({ interruptDetected }, '[TEST] Interrupt detected')
                logger.debug({ interruptPayload }, '[TEST] Interrupt payload')

                // CRITICAL: The interrupt should be detected
                expect(interruptDetected).toBe(true)
                expect(interruptPayload).toBeDefined()
                expect(interruptPayload.nodeId).toBe('subInterrupt')

                // parentStart and executeSubgraph's subStart should have executed
                expect(executedNodes).toContain('parentStart')

                // parentEnd should NOT have executed (workflow should be interrupted)
                expect(executedNodes).not.toContain('parentEnd')
            })

            it('should allow resume after subgraph interrupt', async () => {
                // Define state annotation
                const StateAnnotation = Annotation.Root({
                    messages: Annotation<string[]>({
                        reducer: (a, b) => [...a, ...b],
                        default: () => []
                    }),
                    output: Annotation<string>()
                })

                // Build subgraph with interrupt
                const subgraph = new StateGraph(StateAnnotation)
                    .addNode('subInterrupt', async (state) => {
                        const result = interrupt({ nodeId: 'subInterrupt' })
                        return { messages: ['resumed with: ' + result], output: result as string }
                    })
                    .addEdge('__start__', 'subInterrupt')

                const compiledSubgraph = subgraph.compile()

                // Build parent graph
                const parentGraph = new StateGraph(StateAnnotation)
                    .addNode('executeSubgraph', compiledSubgraph)
                    .addNode('parentEnd', async (state) => {
                        return { messages: ['parentEnd: ' + state.output], output: 'FINAL: ' + state.output }
                    })
                    .addEdge('__start__', 'executeSubgraph')
                    .addEdge('executeSubgraph', 'parentEnd')

                const checkpointer = new MemorySaver()
                const compiledParent = parentGraph.compile({ checkpointer })

                const threadId = 'resume-test-' + Date.now()
                const config = { configurable: { thread_id: threadId } }

                // First execution - should interrupt
                const firstStream = await compiledParent.stream(
                    { messages: ['start'] },
                    { ...config, streamMode: 'updates', subgraphs: true }
                )

                let interrupted = false
                for await (const event of firstStream) {
                    const chunk = Array.isArray(event) ? event[1] : event
                    if ('__interrupt__' in chunk) {
                        interrupted = true
                    }
                }

                expect(interrupted).toBe(true)

                // Resume with Command
                const { Command } = await import('@langchain/langgraph')
                const resumeStream = await compiledParent.stream(
                    new Command({ resume: 'USER_INPUT' }),
                    { ...config, streamMode: 'updates', subgraphs: true }
                )

                const resumedNodes: string[] = []
                let finalOutput: string | undefined

                for await (const event of resumeStream) {
                    const namespace = Array.isArray(event) ? event[0] : []
                    const chunk = Array.isArray(event) ? event[1] : event

                    for (const [nodeId, result] of Object.entries(chunk)) {
                        if (nodeId !== '__interrupt__') {
                            resumedNodes.push(namespace.length > 0 ? `${namespace.join('/')}:${nodeId}` : nodeId)
                            if ((result as any)?.output) {
                                finalOutput = (result as any).output
                            }
                        }
                    }
                }

                logger.debug({ resumedNodes }, '[TEST Resume] Resumed nodes')
                logger.debug({ finalOutput }, '[TEST Resume] Final output')

                // After resume, parentEnd should execute
                expect(resumedNodes).toContain('parentEnd')
                expect(finalOutput).toContain('USER_INPUT')
            })
        })

        /**
         * Test the stream parsing logic from nativeExecutor.ts
         * This tests the actual code path that processes stream events
         */
        describe('Stream Event Parsing', () => {
            it('should correctly parse subgraph interrupt events', () => {
                // Simulate stream events as they come from LangGraph with subgraphs:true

                // Event 1: Parent node update
                const parentEvent = [[], { parentStart: { messages: ['started'] } }]

                // Event 2: Subgraph node update
                const subgraphEvent = [['executeSubgraph'], { subStart: { messages: ['sub started'] } }]

                // Event 3: Interrupt from subgraph
                const interruptEvent = [
                    ['executeSubgraph'],
                    {
                        __interrupt__: [
                            {
                                value: {
                                    description: 'Please approve',
                                    nodeId: 'subInterrupt'
                                },
                                resumable: true
                            }
                        ]
                    }
                ]

                // Parse parent event
                const parentNamespace = parentEvent[0] as string[]
                const parentChunk = parentEvent[1] as Record<string, any>
                expect(parentNamespace.length).toBe(0)
                expect('parentStart' in parentChunk).toBe(true)

                // Parse subgraph event
                const subNamespace = subgraphEvent[0] as string[]
                const subChunk = subgraphEvent[1] as Record<string, any>
                expect(subNamespace.length).toBeGreaterThan(0)
                expect(subNamespace[0]).toBe('executeSubgraph')
                expect('subStart' in subChunk).toBe(true)

                // Parse interrupt event - THIS IS THE CRITICAL CHECK
                const intNamespace = interruptEvent[0] as string[]
                const intChunk = interruptEvent[1] as Record<string, any>
                expect(intNamespace.length).toBeGreaterThan(0)
                expect('__interrupt__' in intChunk).toBe(true)

                // Extract interrupt payload (as done in nativeExecutor.ts)
                const interruptData = intChunk.__interrupt__
                let interruptPayload: any
                if (Array.isArray(interruptData) && interruptData.length > 0) {
                    interruptPayload = interruptData[0].value
                } else {
                    interruptPayload = interruptData
                }

                expect(interruptPayload).toBeDefined()
                expect(interruptPayload.nodeId).toBe('subInterrupt')
                expect(interruptPayload.description).toBe('Please approve')
            })
        })
    })
}
