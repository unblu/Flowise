import http from 'http'
import crypto from 'crypto'
import { FAKE_EMBEDDINGS_HOST, FAKE_EMBEDDINGS_PORT, FAKE_EMBEDDINGS_URL } from './config'
import { logger } from './logger'

let server: http.Server | null = null

export interface FakeEmbeddingsConfig {
    host: string
    port: number
    url: string
}

// Default embedding dimension (OpenAI text-embedding-ada-002 uses 1536)
const EMBEDDING_DIMENSION = 1536

/**
 * Generate a deterministic embedding vector from text.
 * Uses SHA-256 hash to ensure same input always produces same output.
 */
function textToEmbedding(text: string, dimension: number = EMBEDDING_DIMENSION): number[] {
    // Create a deterministic seed from the text
    const hash = crypto.createHash('sha256').update(text).digest('hex')

    // Generate deterministic "random" numbers from hash
    const embedding: number[] = []
    for (let i = 0; i < dimension; i++) {
        // Use different parts of hash + index to generate each dimension
        const seed = crypto
            .createHash('md5')
            .update(hash + i.toString())
            .digest('hex')
        // Convert first 8 hex chars to a number between -1 and 1
        const num = parseInt(seed.substring(0, 8), 16)
        embedding.push((num / 0xffffffff) * 2 - 1)
    }

    // Normalize the vector (L2 normalization)
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0))
    return embedding.map((val) => val / magnitude)
}

/**
 * Returns the Fake Embeddings server config.
 */
export function getFakeEmbeddingsConfig(): FakeEmbeddingsConfig {
    return {
        host: FAKE_EMBEDDINGS_HOST,
        port: FAKE_EMBEDDINGS_PORT,
        url: FAKE_EMBEDDINGS_URL
    }
}

/**
 * Parse JSON body from incoming request.
 */
function parseJsonBody(req: http.IncomingMessage): Promise<any> {
    return new Promise((resolve, reject) => {
        let body = ''
        req.on('data', (chunk) => (body += chunk))
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {})
            } catch {
                reject(new Error('Invalid JSON'))
            }
        })
        req.on('error', reject)
    })
}

/**
 * Send JSON response.
 */
function sendJson(res: http.ServerResponse, statusCode: number, data: any): void {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
}

/**
 * Starts a fake OpenAI-compatible embeddings server for E2E tests.
 *
 * Features:
 * - OpenAI-compatible /v1/embeddings endpoint
 * - Deterministic embeddings (same input = same output)
 * - No external API keys required
 * - Instant startup (no model loading)
 */
export async function startFakeEmbeddingsServer(): Promise<FakeEmbeddingsConfig> {
    if (server) {
        logger.info('Fake Embeddings server already running, reusing...')
        return getFakeEmbeddingsConfig()
    }

    server = http.createServer(async (req, res) => {
        const url = req.url || ''
        const method = req.method || 'GET'

        // Log ALL incoming requests for debugging
        logger.info(`[FakeEmbeddings] ${method} ${url}`)

        try {
            // Health check endpoint
            if (method === 'GET' && url === '/health') {
                return sendJson(res, 200, { status: 'ok' })
            }

            // OpenAI-compatible models endpoint
            if (method === 'GET' && (url === '/v1/models' || url === '/models')) {
                return sendJson(res, 200, {
                    object: 'list',
                    data: [
                        {
                            id: 'text-embedding-ada-002',
                            object: 'model',
                            created: 1677610602,
                            owned_by: 'fake-embeddings'
                        },
                        {
                            id: 'text-embedding-3-small',
                            object: 'model',
                            created: 1677610602,
                            owned_by: 'fake-embeddings'
                        }
                    ]
                })
            }

            // OpenAI-compatible embeddings endpoint
            if (method === 'POST' && (url === '/v1/embeddings' || url === '/embeddings')) {
                const body = await parseJsonBody(req)
                const { input, model = 'text-embedding-ada-002', dimensions } = body

                // Use requested dimensions if provided (OpenAI text-embedding-3 feature), otherwise use default
                const embeddingDim = dimensions || EMBEDDING_DIMENSION
                logger.info(`[FakeEmbeddings] Creating embeddings for model: ${model}, input count: ${Array.isArray(input) ? input.length : 1}, requested dimensions: ${dimensions || 'default'}, using: ${embeddingDim}`)

                if (!input) {
                    return sendJson(res, 400, {
                        error: {
                            message: 'Missing required parameter: input',
                            type: 'invalid_request_error',
                            param: 'input',
                            code: null
                        }
                    })
                }

                // Handle both single string and array of strings
                const texts = Array.isArray(input) ? input : [input]

                const data = texts.map((text: any, index: number) => {
                    const emb = textToEmbedding(String(text), embeddingDim)
                    logger.info(`[FakeEmbeddings] Generated embedding ${index}: dimension=${emb.length}, first3=[${emb.slice(0,3).join(',')}]`)
                    return {
                        object: 'embedding',
                        index,
                        embedding: emb
                    }
                })

                // Log the full response structure for debugging
                const response = {
                    object: 'list',
                    data,
                    model,
                    usage: {
                        prompt_tokens: texts.reduce((sum: number, text: any) => sum + Math.ceil(String(text).length / 4), 0),
                        total_tokens: texts.reduce((sum: number, text: any) => sum + Math.ceil(String(text).length / 4), 0)
                    }
                }
                logger.info(`[FakeEmbeddings] Response: ${data.length} embeddings, each with ${data[0]?.embedding?.length} dimensions`)

                return sendJson(res, 200, response)
            }

            // Not found
            sendJson(res, 404, { error: 'Not found' })
        } catch (error) {
            logger.error(`Fake Embeddings server error: ${error}`)
            sendJson(res, 500, { error: 'Internal server error' })
        }
    })

    // Start server
    return new Promise((resolve, reject) => {
        server!.listen(FAKE_EMBEDDINGS_PORT, FAKE_EMBEDDINGS_HOST, () => {
            const config = getFakeEmbeddingsConfig()
            logger.info(`Fake Embeddings server started at ${config.url}`)
            resolve(config)
        })

        server!.on('error', (err: NodeJS.ErrnoException) => {
            if (err.code === 'EADDRINUSE') {
                logger.error(`Port ${FAKE_EMBEDDINGS_PORT} is already in use`)
            }
            reject(err)
        })
    })
}

/**
 * Stops the Fake Embeddings server.
 */
export async function stopFakeEmbeddingsServer(): Promise<void> {
    if (server) {
        return new Promise((resolve) => {
            server!.close(() => {
                logger.info('Fake Embeddings server stopped')
                server = null
                resolve()
            })
        })
    }
}
