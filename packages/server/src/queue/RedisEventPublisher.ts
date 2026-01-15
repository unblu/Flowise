import { IServerSideEventStreamer } from 'flowise-components'
import { createClient } from 'redis'
import logger from '../utils/logger'

export class RedisEventPublisher implements IServerSideEventStreamer {
    private redisPublisher: ReturnType<typeof createClient>

    constructor() {
        if (process.env.REDIS_URL) {
            this.redisPublisher = createClient({
                url: process.env.REDIS_URL,
                socket: {
                    keepAlive:
                        process.env.REDIS_KEEP_ALIVE && !isNaN(parseInt(process.env.REDIS_KEEP_ALIVE, 10))
                            ? parseInt(process.env.REDIS_KEEP_ALIVE, 10)
                            : undefined
                },
                pingInterval:
                    process.env.REDIS_KEEP_ALIVE && !isNaN(parseInt(process.env.REDIS_KEEP_ALIVE, 10))
                        ? parseInt(process.env.REDIS_KEEP_ALIVE, 10)
                        : undefined
            })
        } else {
            this.redisPublisher = createClient({
                username: process.env.REDIS_USERNAME || undefined,
                password: process.env.REDIS_PASSWORD || undefined,
                socket: {
                    host: process.env.REDIS_HOST || 'localhost',
                    port: parseInt(process.env.REDIS_PORT || '6379'),
                    tls: process.env.REDIS_TLS === 'true',
                    cert: process.env.REDIS_CERT ? Buffer.from(process.env.REDIS_CERT, 'base64') : undefined,
                    key: process.env.REDIS_KEY ? Buffer.from(process.env.REDIS_KEY, 'base64') : undefined,
                    ca: process.env.REDIS_CA ? Buffer.from(process.env.REDIS_CA, 'base64') : undefined,
                    keepAlive:
                        process.env.REDIS_KEEP_ALIVE && !isNaN(parseInt(process.env.REDIS_KEEP_ALIVE, 10))
                            ? parseInt(process.env.REDIS_KEEP_ALIVE, 10)
                            : undefined
                },
                pingInterval:
                    process.env.REDIS_KEEP_ALIVE && !isNaN(parseInt(process.env.REDIS_KEEP_ALIVE, 10))
                        ? parseInt(process.env.REDIS_KEEP_ALIVE, 10)
                        : undefined
            })
        }

        this.setupEventListeners()
    }

    private setupEventListeners() {
        this.redisPublisher.on('connect', () => {
            logger.info(`[RedisEventPublisher] Redis client connecting...`)
        })

        this.redisPublisher.on('ready', () => {
            logger.info(`[RedisEventPublisher] Redis client ready and connected`)
        })

        this.redisPublisher.on('error', (err) => {
            logger.error(
                { err, isReady: this.redisPublisher.isReady, isOpen: this.redisPublisher.isOpen },
                '[RedisEventPublisher] Redis client error'
            )
        })

        this.redisPublisher.on('end', () => {
            logger.warn(`[RedisEventPublisher] Redis client connection ended`)
        })

        this.redisPublisher.on('reconnecting', () => {
            logger.info(`[RedisEventPublisher] Redis client reconnecting...`)
        })
    }

    isConnected() {
        return this.redisPublisher.isReady
    }

    async connect() {
        await this.redisPublisher.connect()
    }

    streamCustomEvent(chatId: string, eventType: string, data: any) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType,
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming custom event')
        }
    }

    streamStartEvent(chatId: string, data: string) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'start',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming start event')
        }
    }

    streamTokenEvent(chatId: string, data: string) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'token',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming token event')
        }
    }

    streamSourceDocumentsEvent(chatId: string, data: any) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'sourceDocuments',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming sourceDocuments event')
        }
    }

    streamArtifactsEvent(chatId: string, data: any) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'artifacts',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming artifacts event')
        }
    }

    streamUsedToolsEvent(chatId: string, data: any) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'usedTools',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming usedTools event')
        }
    }

    streamCalledToolsEvent(chatId: string, data: any) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'calledTools',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming calledTools event')
        }
    }

    streamFileAnnotationsEvent(chatId: string, data: any) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'fileAnnotations',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming fileAnnotations event')
        }
    }

    streamToolEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'tool',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming tool event')
        }
    }

    streamAgentReasoningEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'agentReasoning',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming agentReasoning event')
        }
    }

    streamAgentFlowEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'agentFlowEvent',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming agentFlow event')
        }
    }

    streamAgentFlowExecutedDataEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'agentFlowExecutedData',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming agentFlowExecutedData event')
        }
    }

    streamNextAgentEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'nextAgent',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming nextAgent event')
        }
    }

    streamNextAgentFlowEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'nextAgentFlow',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming nextAgentFlow event')
        }
    }

    streamActionEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'action',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming action event')
        }
    }

    streamAbortEvent(chatId: string): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'abort',
                    data: '[DONE]'
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming abort event')
        }
    }

    streamEndEvent(_: string) {
        // placeholder for future use
    }

    streamErrorEvent(chatId: string, msg: string) {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'error',
                    data: msg
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming error event')
        }
    }

    streamMetadataEvent(chatId: string, apiResponse: any) {
        try {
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
            if (Object.keys(metadataJson).length > 0) {
                this.streamCustomEvent(chatId, 'metadata', metadataJson)
            }
        } catch (error) {
            logger.error({ err: error }, 'Error streaming metadata event')
        }
    }

    streamUsageMetadataEvent(chatId: string, data: any): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    eventType: 'usageMetadata',
                    data
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming usage metadata event')
        }
    }

    streamTTSStartEvent(chatId: string, chatMessageId: string, format: string): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    chatMessageId,
                    eventType: 'tts_start',
                    data: { format }
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming TTS start event')
        }
    }

    streamTTSDataEvent(chatId: string, chatMessageId: string, audioChunk: string): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    chatMessageId,
                    eventType: 'tts_data',
                    data: audioChunk
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming TTS data event')
        }
    }

    streamTTSEndEvent(chatId: string, chatMessageId: string): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    chatMessageId,
                    eventType: 'tts_end',
                    data: {}
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming TTS end event')
        }
    }

    streamTTSAbortEvent(chatId: string, chatMessageId: string): void {
        try {
            this.redisPublisher.publish(
                chatId,
                JSON.stringify({
                    chatId,
                    chatMessageId,
                    eventType: 'tts_abort',
                    data: {}
                })
            )
        } catch (error) {
            logger.error({ err: error }, 'Error streaming TTS abort event')
        }
    }

    async disconnect() {
        if (this.redisPublisher) {
            await this.redisPublisher.quit()
        }
    }
}
