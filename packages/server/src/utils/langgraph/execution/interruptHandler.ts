import { v4 as uuidv4 } from 'uuid'
import { HumanInputAction, NativeFlowExecutionResult } from './types'
import { cacheThreadId } from './graphCache'
import { NodeStatusStreamer } from '../streaming/nodeStatusStreamer'
import logger from '../../../utils/logger'

/**
 * Check if a graph execution was interrupted
 */
export function checkForInterrupt(graphState: any): { isInterrupted: boolean; interruptPayload?: any } {
    const interruptInfo = graphState?.tasks?.find((t: any) => t.interrupts?.length > 0)
    const isInterrupted = !!interruptInfo
    const interruptPayload = interruptInfo?.interrupts?.[0]?.value

    return { isInterrupted, interruptPayload }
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
        if (interruptPayload?.nodeId) {
            streamer.streamNodeStatus(interruptPayload.nodeId, 'STOPPED', finalState)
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

    // Extract output from state
    let output = finalState?.output

    // If output is an object with 'content' property, extract the content
    if (output && typeof output === 'object' && 'content' in output) {
        output = output.content
    }

    // Fallback to last message content
    if (!output && finalState?.messages?.length > 0) {
        output = finalState.messages[finalState.messages.length - 1].content
    }

    // Stream events if streamer available
    if (streamer) {
        // NOTE: We do NOT stream the output here because:
        // 1. For streaming mode, output is already streamed during node execution
        //    (via executeWithStreaming -> streamCustomEvent or via node's own streaming)
        // 2. Streaming it again here would cause duplicate messages in the UI
        streamer.streamFlowEvent('FINISHED')
        streamer.streamEnd()
    }

    // Get executed data from streamer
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
 * Format messages for response
 */
function formatMessages(messages: any[]): any[] {
    if (!messages) return []
    return messages.map((msg: any) => ({
        type: msg._getType?.() || 'unknown',
        content: msg.content
    }))
}
