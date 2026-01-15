import { Response } from 'express'
import { IServerSideEventStreamer } from 'flowise-components'
import logger from './logger'

// define a new type that has a client type (INTERNAL or EXTERNAL) and Response type
type Client = {
    // future use
    clientType: 'INTERNAL' | 'EXTERNAL'
    response: Response
    // optional property with default value
    started?: boolean
}

export class SSEStreamer implements IServerSideEventStreamer {
    clients: { [id: string]: Client } = {}

    addExternalClient(chatId: string, res: Response) {
        logger.debug({ chatId }, '[SSEStreamer] Adding EXTERNAL client')
        this.clients[chatId] = { clientType: 'EXTERNAL', response: res, started: false }
    }

    addClient(chatId: string, res: Response) {
        logger.debug({ chatId }, '[SSEStreamer] Adding INTERNAL client')
        this.clients[chatId] = { clientType: 'INTERNAL', response: res, started: false }
    }

    removeClient(chatId: string) {
        const client = this.clients[chatId]
        if (client) {
            logger.debug({ chatId }, '[SSEStreamer] Removing client (sending final END with [DONE])')
            const clientResponse = {
                event: 'end',
                data: '[DONE]'
            }
            client.response.write('message\ndata:' + JSON.stringify(clientResponse) + '\n\n')
            client.response.end()
            delete this.clients[chatId]
        } else {
            logger.debug({ chatId }, '[SSEStreamer] removeClient called but no client')
        }
    }

    streamCustomEvent(chatId: string, eventType: string, data: any) {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: eventType,
                data: data
            }
            // Log custom events, especially token events
            const dataPreview = typeof data === 'string' ? data.substring(0, 50) : JSON.stringify(data).substring(0, 50)
            logger.debug({ chatId, eventType, dataPreview }, '[SSEStreamer] Sending CUSTOM event')
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }

    streamStartEvent(chatId: string, data: string) {
        const client = this.clients[chatId]
        // prevent multiple start events being streamed to the client
        if (client && !client.started) {
            const clientResponse = {
                event: 'start',
                data: data
            }
            logger.debug({ chatId }, '[SSEStreamer] Sending START event')
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
            client.started = true
        } else if (client && client.started) {
            logger.debug({ chatId }, '[SSEStreamer] BLOCKED duplicate START event (already started)')
        } else if (!client) {
            logger.debug({ chatId }, '[SSEStreamer] BLOCKED START event (no client)')
        }
    }

    streamTokenEvent(chatId: string, data: string) {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'token',
                data: data
            }
            logger.debug({ chatId, tokenPreview: data.substring(0, 50) }, '[SSEStreamer] Sending TOKEN event')
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        } else {
            logger.debug({ chatId }, '[SSEStreamer] BLOCKED TOKEN event (no client)')
        }
    }

    streamSourceDocumentsEvent(chatId: string, data: any) {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'sourceDocuments',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamArtifactsEvent(chatId: string, data: any) {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'artifacts',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamUsedToolsEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'usedTools',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamCalledToolsEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'calledTools',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamFileAnnotationsEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'fileAnnotations',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamToolEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'tool',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamAgentReasoningEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'agentReasoning',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamNextAgentEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'nextAgent',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamAgentFlowEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'agentFlowEvent',
                data: data
            }
            logger.debug({ chatId, data }, '[SSEStreamer] Sending AGENT_FLOW_EVENT')
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        } else {
            logger.debug({ chatId, data }, '[SSEStreamer] BLOCKED AGENT_FLOW_EVENT (no client)')
        }
    }
    streamAgentFlowExecutedDataEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'agentFlowExecutedData',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamNextAgentFlowEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'nextAgentFlow',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }
    streamActionEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'action',
                data: data
            }
            logger.debug({ chatId }, '[SSEStreamer] Sending ACTION event')
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        } else {
            logger.debug({ chatId }, '[SSEStreamer] BLOCKED ACTION event (no client)')
        }
    }

    streamAbortEvent(chatId: string): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'abort',
                data: '[DONE]'
            }
            client.response.write('message\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }

    streamEndEvent(chatId: string) {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'end',
                data: ''
            }
            logger.debug({ chatId }, '[SSEStreamer] Sending END event')
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
            // Reset started flag so next message can send a new start event
            client.started = false
        } else {
            logger.debug({ chatId }, '[SSEStreamer] BLOCKED END event (no client)')
        }
    }

    streamErrorEvent(chatId: string, msg: string) {
        if (msg.includes('401 Incorrect API key provided')) msg = '401 Invalid model key or Incorrect local model configuration.'
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'error',
                data: msg
            }
            client.response.write('message\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }

    streamMetadataEvent(chatId: string, apiResponse: any) {
        const metadataJson: any = {}
        if (apiResponse.chatId) {
            metadataJson['chatId'] = apiResponse.chatId
        }
        if (apiResponse.chatMessageId) {
            metadataJson['chatMessageId'] = apiResponse.chatMessageId
        }
        if (apiResponse.question) {
            metadataJson['question'] = apiResponse.question
        }
        if (apiResponse.sessionId) {
            metadataJson['sessionId'] = apiResponse.sessionId
        }
        if (apiResponse.memoryType) {
            metadataJson['memoryType'] = apiResponse.memoryType
        }
        if (apiResponse.followUpPrompts) {
            metadataJson['followUpPrompts'] =
                typeof apiResponse.followUpPrompts === 'string' ? JSON.parse(apiResponse.followUpPrompts) : apiResponse.followUpPrompts
        }
        if (apiResponse.flowVariables) {
            metadataJson['flowVariables'] =
                typeof apiResponse.flowVariables === 'string' ? JSON.parse(apiResponse.flowVariables) : apiResponse.flowVariables
        }
        if (Object.keys(metadataJson).length > 0) {
            this.streamCustomEvent(chatId, 'metadata', metadataJson)
        }
    }

    streamUsageMetadataEvent(chatId: string, data: any): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'usageMetadata',
                data: data
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }

    streamTTSStartEvent(chatId: string, chatMessageId: string, format: string): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'tts_start',
                data: { chatMessageId, format }
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }

    streamTTSDataEvent(chatId: string, chatMessageId: string, audioChunk: string): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'tts_data',
                data: { chatMessageId, audioChunk }
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }

    streamTTSEndEvent(chatId: string, chatMessageId: string): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'tts_end',
                data: { chatMessageId }
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
        }
    }

    streamTTSAbortEvent(chatId: string, chatMessageId: string): void {
        const client = this.clients[chatId]
        if (client) {
            const clientResponse = {
                event: 'tts_abort',
                data: { chatMessageId }
            }
            client.response.write('message:\ndata:' + JSON.stringify(clientResponse) + '\n\n')
            client.response.end()
            delete this.clients[chatId]
        }
    }
}
