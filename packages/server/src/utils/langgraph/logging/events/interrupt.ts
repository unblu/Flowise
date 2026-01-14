/**
 * Interrupt/Resume Events
 *
 * Logs human-in-the-loop interrupts and checkpointing
 */

import { isEnabled } from '../config'
import { createBaseEvent, logEvent, preview } from '../formatter'
import { LogContext, InterruptEvent, InterruptResumeEvent, InterruptCheckpointEvent } from '../types'

/**
 * Log interrupt triggered
 */
export function interrupted(
    nodeId: string,
    nodeType: string,
    description: string | undefined,
    enableFeedback: boolean,
    context?: LogContext
): void {
    if (!isEnabled('interrupt')) return

    const event: InterruptEvent = {
        ...createBaseEvent('interrupt', 'interrupted', context),
        nodeId,
        data: {
            nodeType,
            ...(description && { description: preview(description) }),
            enableFeedback
        }
    }

    logEvent(event)
}

/**
 * Log resume from interrupt
 */
export function resumed(
    nodeId: string,
    humanInputType: 'proceed' | 'reject',
    feedback: string | undefined,
    context?: LogContext
): void {
    if (!isEnabled('interrupt')) return

    const event: InterruptResumeEvent = {
        ...createBaseEvent('interrupt', 'resumed', context),
        nodeId,
        data: {
            humanInputType,
            hasFeedback: !!feedback,
            ...(feedback && { feedbackPreview: preview(feedback) })
        }
    }

    logEvent(event)
}

/**
 * Log checkpoint save
 */
export function checkpointSave(checkpointId: string | undefined, hasState: boolean, hasPendingWrites: boolean, context?: LogContext): void {
    if (!isEnabled('interrupt')) return

    const event: InterruptCheckpointEvent = {
        ...createBaseEvent('interrupt', 'checkpoint', context),
        data: {
            action: 'save',
            ...(checkpointId && { checkpointId }),
            hasState,
            hasPendingWrites
        }
    }

    logEvent(event)
}

/**
 * Log checkpoint restore
 */
export function checkpointRestore(checkpointId: string | undefined, hasState: boolean, hasPendingWrites: boolean, context?: LogContext): void {
    if (!isEnabled('interrupt')) return

    const event: InterruptCheckpointEvent = {
        ...createBaseEvent('interrupt', 'checkpoint', context),
        data: {
            action: 'restore',
            ...(checkpointId && { checkpointId }),
            hasState,
            hasPendingWrites
        }
    }

    logEvent(event)
}

/**
 * Log thread ID caching for resume
 */
export function threadCached(chatId: string, threadId: string, context?: LogContext): void {
    if (!isEnabled('interrupt')) return

    logEvent({
        ...createBaseEvent('interrupt', 'thread_cached', context),
        data: {
            chatId,
            threadId
        }
    })
}

/**
 * Log thread ID retrieval for resume
 */
export function threadRetrieved(chatId: string, threadId: string | undefined, found: boolean, context?: LogContext): void {
    if (!isEnabled('interrupt')) return

    logEvent({
        ...createBaseEvent('interrupt', 'thread_retrieved', context),
        data: {
            chatId,
            ...(threadId && { threadId }),
            found
        }
    })
}

/**
 * Log human input action sent to UI
 */
export function actionSent(nodeId: string, actionType: string, context?: LogContext): void {
    if (!isEnabled('interrupt')) return

    logEvent({
        ...createBaseEvent('interrupt', 'action_sent', context),
        nodeId,
        data: {
            actionType
        }
    })
}

export const interruptEvents = {
    interrupted,
    resumed,
    checkpointSave,
    checkpointRestore,
    threadCached,
    threadRetrieved,
    actionSent
}
