/**
 * Redis-based Checkpointer for LangGraph
 *
 * Features:
 * - V8 serialization + gzip compression (~80% size reduction)
 * - TTL support for automatic cleanup
 * - Multi-worker safe (shared state via Redis)
 * - Survives server restarts
 */

import { BaseCheckpointSaver, Checkpoint, CheckpointMetadata, CheckpointTuple } from '@langchain/langgraph-checkpoint'
import { RunnableConfig } from '@langchain/core/runnables'
import { SerializerProtocol } from '@langchain/langgraph-checkpoint'
import Redis, { RedisOptions } from 'ioredis'
import v8 from 'v8'
import { gzip, gunzip } from 'zlib'
import { promisify } from 'util'
import logger from '../../logger'

// Promisified async versions of gzip/gunzip - non-blocking!
const gzipAsync = promisify(gzip)
const gunzipAsync = promisify(gunzip)

/**
 * V8 + gzip Serializer (Async)
 *
 * Uses async gzip/gunzip to avoid blocking the Node.js event loop.
 * ~80% smaller than JSON, uses Node.js built-ins only.
 */
class V8GzipSerializer implements SerializerProtocol {
    async dumpsTyped(obj: any): Promise<[string, Uint8Array]> {
        if (obj instanceof Uint8Array) {
            return ['bytes', obj]
        }
        try {
            const v8Buffer = v8.serialize(obj)
            // Async gzip - doesn't block the event loop
            const compressed = await gzipAsync(v8Buffer)
            return ['v8gzip', compressed]
        } catch (error) {
            // Fallback to JSON for non-V8-serializable objects
            const json = JSON.stringify(obj)
            const compressed = await gzipAsync(Buffer.from(json, 'utf8'))
            return ['jsongzip', compressed]
        }
    }

    async loadsTyped(type: string, data: Uint8Array | string): Promise<any> {
        if (type === 'bytes') {
            return typeof data === 'string' ? Buffer.from(data, 'base64') : data
        }

        const buffer = typeof data === 'string' ? Buffer.from(data, 'base64') : Buffer.from(data)

        if (type === 'v8gzip') {
            // Async gunzip - doesn't block the event loop
            const decompressed = await gunzipAsync(buffer)
            return v8.deserialize(decompressed)
        }

        if (type === 'jsongzip') {
            const decompressed = await gunzipAsync(buffer)
            return JSON.parse(decompressed.toString('utf8'))
        }

        // Fallback for legacy JSON type
        if (type === 'json') {
            const str = typeof data === 'string' ? data : Buffer.from(data).toString('utf8')
            return JSON.parse(str)
        }

        throw new Error(`Unknown serialization type: ${type}`)
    }
}

export interface RedisSaverOptions {
    /** Redis key prefix (e.g., "flowise:lg:chatflowId:") */
    keyPrefix?: string
    /** TTL in seconds for checkpoints (default: 3600 = 1 hour) */
    ttlSeconds?: number
    /** Redis connection options (if not using environment variables) */
    redisOptions?: RedisOptions
}

/**
 * Redis-based checkpoint saver for LangGraph
 */
export class RedisSaver extends BaseCheckpointSaver {
    private redis: Redis
    private keyPrefix: string
    private ttlSeconds: number

    constructor(options: RedisSaverOptions = {}) {
        super(new V8GzipSerializer())

        this.keyPrefix = options.keyPrefix || 'langgraph:'
        this.ttlSeconds = options.ttlSeconds || 3600

        // Create Redis connection using Flowise's configuration pattern
        const redisOptions = options.redisOptions || this.getRedisOptionsFromEnv()
        this.redis = new Redis(redisOptions)

        this.redis.on('error', (err) => {
            logger.error(`[RedisSaver] Redis connection error: ${err.message}`)
        })

        this.redis.on('connect', () => {
            logger.debug(`[RedisSaver] Connected to Redis`)
        })
    }

    private getRedisOptionsFromEnv(): RedisOptions {
        if (process.env.REDIS_URL) {
            let tlsOpts: RedisOptions['tls'] = undefined
            if (process.env.REDIS_URL.startsWith('rediss://')) {
                tlsOpts = { rejectUnauthorized: false }
            } else if (process.env.REDIS_TLS === 'true') {
                tlsOpts = {
                    cert: process.env.REDIS_CERT ? Buffer.from(process.env.REDIS_CERT, 'base64') : undefined,
                    key: process.env.REDIS_KEY ? Buffer.from(process.env.REDIS_KEY, 'base64') : undefined,
                    ca: process.env.REDIS_CA ? Buffer.from(process.env.REDIS_CA, 'base64') : undefined
                }
            }
            return {
                host: process.env.REDIS_URL,
                tls: tlsOpts,
                lazyConnect: true
            }
        }

        let tlsOpts: RedisOptions['tls'] = undefined
        if (process.env.REDIS_TLS === 'true') {
            tlsOpts = {
                cert: process.env.REDIS_CERT ? Buffer.from(process.env.REDIS_CERT, 'base64') : undefined,
                key: process.env.REDIS_KEY ? Buffer.from(process.env.REDIS_KEY, 'base64') : undefined,
                ca: process.env.REDIS_CA ? Buffer.from(process.env.REDIS_CA, 'base64') : undefined
            }
        }

        return {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            username: process.env.REDIS_USERNAME || undefined,
            password: process.env.REDIS_PASSWORD || undefined,
            tls: tlsOpts,
            lazyConnect: true
        }
    }

    /**
     * Generate Redis key for checkpoint storage
     */
    private getCheckpointKey(threadId: string, checkpointNs: string, checkpointId: string): string {
        return `${this.keyPrefix}cp:${threadId}:${checkpointNs}:${checkpointId}`
    }

    /**
     * Generate Redis key for writes storage
     */
    private getWritesKey(threadId: string, checkpointNs: string, checkpointId: string): string {
        return `${this.keyPrefix}wr:${threadId}:${checkpointNs}:${checkpointId}`
    }

    /**
     * Generate Redis key for thread index (to find latest checkpoint)
     */
    private getThreadIndexKey(threadId: string, checkpointNs: string): string {
        return `${this.keyPrefix}idx:${threadId}:${checkpointNs}`
    }

    async getTuple(config: RunnableConfig): Promise<CheckpointTuple | undefined> {
        const threadId = config.configurable?.thread_id
        const checkpointNs = config.configurable?.checkpoint_ns ?? ''
        let checkpointId = config.configurable?.checkpoint_id

        if (!threadId) {
            return undefined
        }

        try {
            // If no checkpoint_id specified, get the latest one
            if (!checkpointId) {
                const indexKey = this.getThreadIndexKey(threadId, checkpointNs)
                const latestId = await this.redis.zrevrange(indexKey, 0, 0)
                if (!latestId || latestId.length === 0) {
                    return undefined
                }
                checkpointId = latestId[0]
            }

            const checkpointKey = this.getCheckpointKey(threadId, checkpointNs, checkpointId)
            const data = await this.redis.hgetallBuffer(checkpointKey)

            if (!data || Object.keys(data).length === 0) {
                return undefined
            }

            // Deserialize checkpoint
            const checkpointType = data.checkpoint_type?.toString() || 'v8gzip'
            const checkpoint = await this.serde.loadsTyped(checkpointType, data.checkpoint)

            // Deserialize metadata
            const metadataType = data.metadata_type?.toString() || 'v8gzip'
            const metadata = await this.serde.loadsTyped(metadataType, data.metadata)

            // Get parent checkpoint ID
            const parentCheckpointId = data.parent_checkpoint_id?.toString() || undefined

            // Get pending writes
            const writesKey = this.getWritesKey(threadId, checkpointNs, checkpointId)
            const writesData = await this.redis.hgetallBuffer(writesKey)
            const pendingWrites: [string, string, any][] = []

            if (writesData) {
                for (const [key, value] of Object.entries(writesData)) {
                    const [taskId, channel, writeType] = key.split(':')
                    const writeValue = await this.serde.loadsTyped(writeType || 'v8gzip', value as Buffer)
                    pendingWrites.push([taskId, channel, writeValue])
                }
            }

            const tuple: CheckpointTuple = {
                config: {
                    configurable: {
                        thread_id: threadId,
                        checkpoint_ns: checkpointNs,
                        checkpoint_id: checkpointId
                    }
                },
                checkpoint,
                metadata,
                pendingWrites
            }

            if (parentCheckpointId) {
                tuple.parentConfig = {
                    configurable: {
                        thread_id: threadId,
                        checkpoint_ns: checkpointNs,
                        checkpoint_id: parentCheckpointId
                    }
                }
            }

            return tuple
        } catch (error) {
            logger.error(`[RedisSaver] Error getting checkpoint: ${error}`)
            return undefined
        }
    }

    async *list(
        config: RunnableConfig,
        options?: { before?: RunnableConfig; limit?: number; filter?: Record<string, any> }
    ): AsyncGenerator<CheckpointTuple> {
        const threadId = config.configurable?.thread_id
        const checkpointNs = config.configurable?.checkpoint_ns ?? ''

        if (!threadId) {
            return
        }

        try {
            const indexKey = this.getThreadIndexKey(threadId, checkpointNs)
            let checkpointIds: string[]

            if (options?.before?.configurable?.checkpoint_id) {
                // Get checkpoints before a specific one
                const beforeId = options.before.configurable.checkpoint_id
                const score = await this.redis.zscore(indexKey, beforeId)
                if (score) {
                    checkpointIds = await this.redis.zrevrangebyscore(
                        indexKey,
                        `(${score}`,
                        '-inf',
                        'LIMIT',
                        0,
                        options?.limit || 100
                    )
                } else {
                    checkpointIds = []
                }
            } else {
                checkpointIds = await this.redis.zrevrange(indexKey, 0, (options?.limit || 100) - 1)
            }

            for (const checkpointId of checkpointIds) {
                const tuple = await this.getTuple({
                    configurable: {
                        thread_id: threadId,
                        checkpoint_ns: checkpointNs,
                        checkpoint_id: checkpointId
                    }
                })

                if (tuple) {
                    // Apply filter if provided
                    if (options?.filter) {
                        const matches = Object.entries(options.filter).every(
                            ([key, value]) => (tuple.metadata as any)?.[key] === value
                        )
                        if (!matches) continue
                    }
                    yield tuple
                }
            }
        } catch (error) {
            logger.error(`[RedisSaver] Error listing checkpoints: ${error}`)
        }
    }

    async put(
        config: RunnableConfig,
        checkpoint: Checkpoint,
        metadata: CheckpointMetadata
    ): Promise<RunnableConfig> {
        const threadId = config.configurable?.thread_id
        const checkpointNs = config.configurable?.checkpoint_ns ?? ''
        const parentCheckpointId = config.configurable?.checkpoint_id

        if (!threadId) {
            throw new Error('thread_id is required in config.configurable')
        }

        try {
            const checkpointKey = this.getCheckpointKey(threadId, checkpointNs, checkpoint.id)
            const indexKey = this.getThreadIndexKey(threadId, checkpointNs)

            // Serialize checkpoint and metadata
            const [checkpointType, serializedCheckpoint] = await this.serde.dumpsTyped(checkpoint)
            const [metadataType, serializedMetadata] = await this.serde.dumpsTyped(metadata)

            // Store checkpoint data
            const pipeline = this.redis.pipeline()

            // Convert Uint8Array to Buffer for Redis compatibility
            pipeline.hset(checkpointKey, {
                checkpoint: Buffer.from(serializedCheckpoint),
                checkpoint_type: checkpointType,
                metadata: Buffer.from(serializedMetadata),
                metadata_type: metadataType,
                ...(parentCheckpointId && { parent_checkpoint_id: parentCheckpointId })
            })

            // Set TTL
            pipeline.expire(checkpointKey, this.ttlSeconds)

            // Add to index (sorted set with timestamp as score)
            const timestamp = new Date(checkpoint.ts).getTime()
            pipeline.zadd(indexKey, timestamp, checkpoint.id)
            pipeline.expire(indexKey, this.ttlSeconds)

            await pipeline.exec()

            logger.debug(`[RedisSaver] Saved checkpoint ${checkpoint.id} for thread ${threadId}`)

            return {
                configurable: {
                    thread_id: threadId,
                    checkpoint_ns: checkpointNs,
                    checkpoint_id: checkpoint.id
                }
            }
        } catch (error) {
            logger.error(`[RedisSaver] Error putting checkpoint: ${error}`)
            throw error
        }
    }

    async putWrites(config: RunnableConfig, writes: [string, any][], taskId: string): Promise<void> {
        const threadId = config.configurable?.thread_id
        const checkpointNs = config.configurable?.checkpoint_ns ?? ''
        const checkpointId = config.configurable?.checkpoint_id

        if (!threadId || !checkpointId) {
            throw new Error('thread_id and checkpoint_id are required in config.configurable')
        }

        try {
            const writesKey = this.getWritesKey(threadId, checkpointNs, checkpointId)
            const pipeline = this.redis.pipeline()

            for (let idx = 0; idx < writes.length; idx++) {
                const [channel, value] = writes[idx]
                const [writeType, serializedValue] = await this.serde.dumpsTyped(value)
                const fieldKey = `${taskId}:${channel}:${writeType}`
                // Convert Uint8Array to Buffer for Redis compatibility
                pipeline.hset(writesKey, fieldKey, Buffer.from(serializedValue))
            }

            pipeline.expire(writesKey, this.ttlSeconds)
            await pipeline.exec()

            logger.debug(`[RedisSaver] Saved ${writes.length} writes for checkpoint ${checkpointId}`)
        } catch (error) {
            logger.error(`[RedisSaver] Error putting writes: ${error}`)
            throw error
        }
    }

    /**
     * Delete all checkpoints for a thread
     */
    async deleteThread(threadId: string): Promise<void> {
        try {
            const pattern = `${this.keyPrefix}*:${threadId}:*`
            let cursor = '0'

            do {
                const [newCursor, keys] = await this.redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100)
                cursor = newCursor

                if (keys.length > 0) {
                    await this.redis.del(...keys)
                }
            } while (cursor !== '0')

            logger.info(`[RedisSaver] Deleted all checkpoints for thread ${threadId}`)
        } catch (error) {
            logger.error(`[RedisSaver] Error deleting thread: ${error}`)
        }
    }

    /**
     * Close Redis connection
     */
    async close(): Promise<void> {
        await this.redis.quit()
        logger.debug(`[RedisSaver] Redis connection closed`)
    }
}
