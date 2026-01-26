/**
 * TextMessage (UnbluTextMessage) node builder
 *
 * Creates TextMessage nodes for sending messages to users
 * with optional quick replies and wait-for-response capability.
 */

import { Position } from './types'

export interface QuickReply {
    text: string
}

export interface TextMessageNodeOptions {
    text: string
    textType?: 'SIMPLE_TEXT' | 'MARKDOWN'
    waitForResponse?: boolean
    quickReplies?: QuickReply[]
    fallbackText?: string
    locale?: string
    label?: string
}

/**
 * Creates a TextMessage (UnbluTextMessage) node definition.
 */
export function createTextMessageNode(
    id: string,
    position: Position,
    options: TextMessageNodeOptions
): object {
    const {
        text,
        textType = 'SIMPLE_TEXT',
        waitForResponse = false,
        quickReplies,
        fallbackText,
        locale,
        label = 'Text Message'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'unbluTextMessageAgentflow',
            version: 1.0,
            type: 'UnbluTextMessage',
            color: '#00A6B4',
            baseClasses: ['UnbluTextMessage'],
            category: 'Chat Messages',
            inputs: {
                text,
                textType,
                waitForResponse,
                ...(quickReplies && { quickReplies }),
                ...(fallbackText && { fallbackText }),
                ...(locale && { locale })
            },
            outputAnchors: [{ id: `${id}-output-unbluTextMessageAgentflow`, label: 'Next', name: 'next' }]
        }
    }
}
