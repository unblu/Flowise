import { v4 as uuidv4 } from 'uuid'
import { HumanInputAction, NativeFlowExecutionResult } from './types'
import { cacheThreadId } from './graphCache'
import { NodeStatusStreamer } from '../streaming/nodeStatusStreamer'
import logger from '../../../utils/logger'

/**
 * Check if a graph execution was interrupted
 * Recursively searches through tasks including subgraph tasks
 */
export function checkForInterrupt(graphState: any): { isInterrupted: boolean; interruptPayload?: any } {
    // First check top-level tasks
    const topLevelInterrupt = graphState?.tasks?.find((t: any) => t.interrupts?.length > 0)
    if (topLevelInterrupt) {
        return {
            isInterrupted: true,
            interruptPayload: topLevelInterrupt.interrupts[0]?.value
        }
    }

    // Recursively check subgraph tasks
    // When getState is called with subgraphs: true, each task may have a nested 'state' property
    // containing the subgraph's state, which also has a 'tasks' array
    const interruptInSubgraph = findInterruptInTasks(graphState?.tasks)
    if (interruptInSubgraph) {
        return {
            isInterrupted: true,
            interruptPayload: interruptInSubgraph
        }
    }

    return { isInterrupted: false }
}

/**
 * Recursively search for interrupts in tasks, including nested subgraph tasks
 */
function findInterruptInTasks(tasks: any[]): any | undefined {
    if (!tasks || !Array.isArray(tasks)) return undefined

    for (const task of tasks) {
        // Check if this task has interrupts
        if (task.interrupts?.length > 0) {
            return task.interrupts[0]?.value
        }

        // Check nested subgraph state if present
        // When using getState with subgraphs: true, subgraph state is in task.state
        if (task.state?.tasks) {
            const nestedInterrupt = findInterruptInTasks(task.state.tasks)
            if (nestedInterrupt) {
                return nestedInterrupt
            }
        }
    }

    return undefined
}

/**
 * Build the humanInputAction structure for the UI
 *
 * If the interrupt payload contains quickReplies, they are shown as buttons.
 * Otherwise, the default Proceed/Reject buttons are shown.
 */
export function buildHumanInputAction(interruptPayload: any, threadId: string): HumanInputAction {
    const quickReplies = interruptPayload?.quickReplies as Array<{ text: string }> | undefined

    // If quickReplies are provided, show them as buttons instead of Proceed/Reject
    if (quickReplies && quickReplies.length > 0) {
        const mapping: Record<string, string> = {}
        const elements: Array<{ type: string; label: string }> = []

        quickReplies.forEach((qr, index) => {
            const key = `quickReply_${index}`
            mapping[key] = qr.text
            elements.push({
                type: 'agentflowv2-quickreply-button',
                label: qr.text
            })
        })

        return {
            id: uuidv4(),
            mapping,
            elements,
            data: {
                nodeId: interruptPayload?.nodeId,
                nodeLabel: 'Quick Reply',
                description: interruptPayload?.description,
                enableFeedback: interruptPayload?.enableFeedback ?? false,
                threadId
            }
        }
    }

    // Default: Proceed/Reject buttons
    return {
        id: uuidv4(),
        mapping: {
            approve: 'Proceed',
            reject: 'Reject'
        },
        elements: [
            { type: 'agentflowv2-approve-button', label: 'Proceed' },
            { type: 'agentflowv2-reject-button', label: 'Reject' }
        ],
        data: {
            nodeId: interruptPayload?.nodeId,
            nodeLabel: 'Human Input',
            description: interruptPayload?.description,
            enableFeedback: interruptPayload?.enableFeedback,
            threadId
        }
    }
}

/**
 * Handle an interrupted execution - streams events and builds result
 */
export function handleInterrupt(
    interruptPayload: any,
    finalState: any,
    executionId: string,
    sessionId: string,
    chatId: string,
    threadId: string,
    streamer?: NodeStatusStreamer
): NativeFlowExecutionResult {
    logger.debug(`[InterruptHandler] Handling interrupt for node: ${interruptPayload?.nodeId}`)

    // Cache the threadId for resume
    cacheThreadId(chatId, threadId)

    // Build humanInputAction for the UI
    const humanInputAction = buildHumanInputAction(interruptPayload, threadId)

    // Extract output (the description message)
    const output = interruptPayload?.description || ''

    // Stream events if streamer available
    if (streamer) {
        // Stream STOPPED status for the interrupted node
        // Use nodeOutput from the interrupt payload if available (contains node-specific result)
        // Fall back to finalState for backwards compatibility
        if (interruptPayload?.nodeId) {
            const nodeStatusData = interruptPayload.nodeOutput
                ? { output: interruptPayload.nodeOutput }
                : finalState
            streamer.streamNodeStatus(interruptPayload.nodeId, 'STOPPED', nodeStatusData)
        }

        // Stream the description as a token event
        // This is the ONLY place where the description should be streamed
        // The HumanInput node does NOT stream because code before interrupt() runs again on resume
        if (output) {
            streamer.streamToken(output)
        }

        streamer.streamFlowEvent('STOPPED')
        streamer.streamAction(humanInputAction)
        streamer.streamEnd()
    }

    // Get executed data from streamer
    const executedData = streamer?.getExecutedData() || []

    return {
        output,
        executionId,
        sessionId,
        chatId,
        threadId,
        messages: formatMessages(finalState?.messages),
        state: finalState?.state || {},
        isInterrupted: true,
        interruptPayload,
        humanInputAction,
        executedData
    }
}

/**
 * Handle a successful (non-interrupted) execution
 */
export function handleSuccess(
    finalState: any,
    executionId: string,
    sessionId: string,
    chatId: string,
    threadId: string,
    streamer?: NodeStatusStreamer
): NativeFlowExecutionResult {
    logger.debug(`[InterruptHandler] Handling successful completion`)

    // Extract output from state with fallbacks
    const output = extractOutput(finalState)

    // Stream events if streamer available
    // NOTE: We do NOT stream the output here because output is already streamed
    // during node execution to avoid duplicate messages in the UI
    if (streamer) {
        streamer.streamFlowEvent('FINISHED')
        streamer.streamEnd()
    }

    const executedData = streamer?.getExecutedData() || []
    logger.debug(`[InterruptHandler] handleSuccess: output=${JSON.stringify(output)?.substring(0, 100)}, executedData.length=${executedData.length}, messages.length=${finalState?.messages?.length || 0}`)

    return {
        output,
        executionId,
        sessionId,
        chatId,
        threadId,
        messages: formatMessages(finalState?.messages),
        state: finalState?.state || {},
        executedData
    }
}

/**
 * Extract output from state with fallbacks
 */
function extractOutput(finalState: any): any {
    let output = finalState?.output

    // If output is an object with 'content' property, extract the content
    if (output && typeof output === 'object' && 'content' in output) {
        output = output.content
    }

    // Fallback to last message content
    if (!output && finalState?.messages?.length > 0) {
        output = finalState.messages[finalState.messages.length - 1].content
    }

    return output
}

/**
 * Format messages for response
 */
function formatMessages(messages: any[]): any[] {
    if (!messages) return []
    return messages.map((msg: any) => ({
        type: msg._getType?.() || 'unknown',
        content: msg.content
    }))
}
