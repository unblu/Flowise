/**
 * Redis-based Checkpointer for LangGraph
 *
 * Features:
 * - Uses JsonPlusSerializer compatible with LangGraph's MemorySaver
 * - TTL support for automatic cleanup
 * - Multi-worker safe (shared state via Redis)
 * - Survives server restarts
 */

import { BaseCheckpointSaver, Checkpoint, CheckpointMetadata, CheckpointTuple } from '@langchain/langgraph-checkpoint'
import { RunnableConfig } from '@langchain/core/runnables'
import { SerializerProtocol } from '@langchain/langgraph-checkpoint'
import { load } from '@langchain/core/load'
import Redis, { RedisOptions } from 'ioredis'
import logger from '../../logger'

/**
 * JSON Plus Serializer - Compatible with LangGraph's built-in serialization
 *
 * Handles special types that JSON.stringify doesn't support:
 * - undefined -> {lc: 2, type: "undefined"}
 * - Set, Map -> {lc: 2, type: "constructor", id: ["Set"|"Map"], args: [...]}
 * - RegExp, Error -> preserved with constructor info
 * - LangChain serializable objects -> uses @langchain/core/load
 */
class JsonPlusSerializer implements SerializerProtocol {
    private _dumps(obj: any): Uint8Array {
        const encoder = new TextEncoder()
        return encoder.encode(JSON.stringify(obj, (_, value) => this._default(value)))
    }

    private _default(obj: any): any {
        if (obj === undefined) {
            return { lc: 2, type: 'undefined' }
        } else if (obj instanceof Set || obj instanceof Map) {
            return {
                lc: 2,
                type: 'constructor',
                id: [obj.constructor.name],
                method: null,
                args: [Array.from(obj)],
                kwargs: {}
            }
        } else if (obj instanceof RegExp) {
            return {
                lc: 2,
                type: 'constructor',
                id: ['RegExp'],
                method: null,
                args: [obj.source, obj.flags],
                kwargs: {}
            }
        } else if (obj instanceof Error) {
            return {
                lc: 2,
                type: 'constructor',
                id: [obj.constructor.name],
                method: null,
                args: [obj.message],
                kwargs: {}
            }
        } else if (obj?.lg_name === 'Send') {
            return { node: obj.node, args: obj.args }
        }
        return obj
    }

    async dumpsTyped(obj: any): Promise<[string, Uint8Array]> {
        if (obj instanceof Uint8Array) {
            return ['bytes', obj]
        }
        return ['json', this._dumps(obj)]
    }

    private isLangChainSerializedObject(value: any): boolean {
        return value !== null && value.lc === 1 && value.type === 'constructor' && Array.isArray(value.id)
    }

    private async _reviver(value: any): Promise<any> {
        if (value && typeof value === 'object') {
            if (Array.isArray(value)) {
                return Promise.all(value.map((item) => this._reviver(item)))
            }

            const revivedObj: Record<string, any> = {}
            for (const [k, v] of Object.entries(value)) {
                revivedObj[k] = await this._reviver(v)
            }

            // Handle undefined
            if (revivedObj.lc === 2 && revivedObj.type === 'undefined') {
                return undefined
            }

            // Handle constructors (Set, Map, RegExp, Error)
            if (revivedObj.lc === 2 && revivedObj.type === 'constructor' && Array.isArray(revivedObj.id)) {
                try {
                    const constructorName = revivedObj.id[revivedObj.id.length - 1]
                    let constructor: any
                    switch (constructorName) {
                        case 'Set':
                            constructor = Set
                            break
                        case 'Map':
                            constructor = Map
                            break
                        case 'RegExp':
                            constructor = RegExp
                            break
                        case 'Error':
                            constructor = Error
                            break
                        default:
                            return revivedObj
                    }
                    if (revivedObj.method) {
                        return constructor[revivedObj.method](...(revivedObj.args || []))
                    }
                    return new constructor(...(revivedObj.args || []))
                } catch {
                    return revivedObj
                }
            }

            // Handle LangChain serializable objects
            if (this.isLangChainSerializedObject(revivedObj)) {
                return load(JSON.stringify(revivedObj))
            }

            return revivedObj
        }
        return value
    }

    private async _loads(data: string): Promise<any> {
        const parsed = JSON.parse(data)
        return this._reviver(parsed)
    }

    async loadsTyped(type: string, data: Uint8Array | string): Promise<any> {
        if (type === 'bytes') {
            return typeof data === 'string' ? new TextEncoder().encode(data) : data
        }
        if (type === 'json') {
            return this._loads(typeof data === 'string' ? data : new TextDecoder().decode(data))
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
    private lastDisconnectWarning: number = 0
    private static readonly DISCONNECT_WARNING_INTERVAL_MS = 60000 // Log at most once per minute

    // Static registry to track all instances for cleanup on shutdown
    private static instances: Set<RedisSaver> = new Set()

    /**
     * Close all RedisSaver instances. Call this on app shutdown.
     */
    static async closeAll(): Promise<void> {
        const closePromises: Promise<void>[] = []
        for (const instance of RedisSaver.instances) {
            closePromises.push(instance.close())
        }
        await Promise.allSettled(closePromises)
        RedisSaver.instances.clear()
        logger.info(`[RedisSaver] Closed all ${closePromises.length} instances`)
    }

    constructor(options: RedisSaverOptions = {}) {
        // Use LangGraph's JsonPlusSerializer for full compatibility with MemorySaver
        // This correctly handles undefined, Set, Map, RegExp, Error, and LangChain objects
        super(new JsonPlusSerializer())

        this.keyPrefix = options.keyPrefix || 'langgraph:'
        this.ttlSeconds = options.ttlSeconds || 3600

        // Create Redis connection using Flowise's configuration pattern
        const redisOptions = options.redisOptions || this.getRedisOptionsFromEnv()

        // Track connection state for retry strategy
        let retriesExhausted = false

        // Add retry strategy to avoid flooding logs on connection failure
        const finalOptions: RedisOptions = {
            ...redisOptions,
            retryStrategy: (times: number) => {
                if (times > 3) {
                    // Stop retrying after 3 attempts, log once
                    logger.warn(`[RedisSaver] Redis connection failed after ${times} attempts. Checkpointing disabled.`)
                    retriesExhausted = true
                    return null // Stop retrying
                }
                // Exponential backoff: 1s, 2s, 4s
                return Math.min(times * 1000, 4000)
            },
            maxRetriesPerRequest: 3, // Allow some retries for transient failures
            // Note: enableOfflineQueue defaults to true, which queues commands while connecting
            reconnectOnError: () => false // Don't auto-reconnect on command errors
        }

        this.redis = new Redis(finalOptions)

        // Track if we've already logged the error to avoid spam
        let errorLogged = false
        this.redis.on('error', (err) => {
            if (!errorLogged) {
                logger.error(`[RedisSaver] Redis connection error: ${err.message}`)
                errorLogged = true
            }
            // If retries are exhausted, disconnect to prevent further error spam
            if (retriesExhausted && this.redis.status !== 'end') {
                this.redis.disconnect(false) // Don't reconnect
            }
        })

        this.redis.on('connect', () => {
            errorLogged = false // Reset on successful connection
            retriesExhausted = false
            logger.debug(`[RedisSaver] Connected to Redis`)
        })

        // Register this instance for cleanup on shutdown
        RedisSaver.instances.add(this)
    }

    private getRedisOptionsFromEnv(): RedisOptions {
        if (process.env.REDIS_URL) {
            // Parse the Redis URL to extract components
            const url = new URL(process.env.REDIS_URL)
            const isSecure = url.protocol === 'rediss:'

            let tlsOpts: RedisOptions['tls'] = undefined
            if (isSecure) {
                tlsOpts = { rejectUnauthorized: false }
            } else if (process.env.REDIS_TLS === 'true') {
                tlsOpts = {
                    cert: process.env.REDIS_CERT ? Buffer.from(process.env.REDIS_CERT, 'base64') : undefined,
                    key: process.env.REDIS_KEY ? Buffer.from(process.env.REDIS_KEY, 'base64') : undefined,
                    ca: process.env.REDIS_CA ? Buffer.from(process.env.REDIS_CA, 'base64') : undefined
                }
            }
            return {
                host: url.hostname,
                port: parseInt(url.port) || 6379,
                username: url.username || undefined,
                password: url.password || undefined,
                db: url.pathname ? parseInt(url.pathname.slice(1)) || 0 : 0,
                tls: tlsOpts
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
            tls: tlsOpts
        }
    }

    /**
     * Check if Redis connection is usable (not disconnected/failed)
     * With enableOfflineQueue: true (default), commands are queued while connecting
     */
    private isConnected(): boolean {
        // Allow commands when connecting, connected, or ready
        // Only block when explicitly disconnected or ended
        const status = this.redis.status
        return status !== 'end' && status !== 'close'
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

        // Gracefully handle disconnected Redis
        if (!this.isConnected()) {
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
            const checkpointType = data.checkpoint_type?.toString() || 'json'
            const checkpoint = await this.serde.loadsTyped(checkpointType, data.checkpoint)

            // Deserialize metadata
            const metadataType = data.metadata_type?.toString() || 'json'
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
                    const writeValue = await this.serde.loadsTyped(writeType || 'json', value as Buffer)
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

        // Gracefully handle disconnected Redis
        if (!this.isConnected()) {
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

        // If Redis is not connected, return config without persisting
        // This allows LangGraph to continue working without checkpointing
        if (!this.isConnected()) {
            const now = Date.now()
            if (now - this.lastDisconnectWarning > RedisSaver.DISCONNECT_WARNING_INTERVAL_MS) {
                this.lastDisconnectWarning = now
                logger.warn(`[RedisSaver] Redis not connected - checkpoints will NOT be persisted (this warning is rate-limited to once per minute)`)
            }
            return {
                configurable: {
                    thread_id: threadId,
                    checkpoint_ns: checkpointNs,
                    checkpoint_id: checkpoint.id
                }
            }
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

        // If Redis is not connected, skip writing (already logged in put())
        if (!this.isConnected()) {
            logger.debug(`[RedisSaver] Redis not connected - skipping ${writes.length} writes for checkpoint ${checkpointId}`)
            return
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
        // Remove from registry first
        RedisSaver.instances.delete(this)

        // Only quit if not already disconnected
        if (this.redis.status !== 'end') {
            try {
                await this.redis.quit()
                logger.debug(`[RedisSaver] Redis connection closed`)
            } catch {
                // Connection might already be closed, just disconnect
                this.redis.disconnect(false)
            }
        }
    }
}
