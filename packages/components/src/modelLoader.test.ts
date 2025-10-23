import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { getModels, getRegions, getModelConfigByModelName, MODEL_TYPE } from './modelLoader'
import axios from 'axios'
import * as fs from 'fs'

vi.mock('axios')
vi.mock('fs', async () => {
    const actual = await vi.importActual('fs')
    return {
        ...actual,
        existsSync: vi.fn(),
        promises: {
            readFile: vi.fn()
        }
    }
})

describe('modelLoader', () => {
    const mockModelsData = {
        chat: [
            {
                name: 'openai',
                models: [
                    { name: 'gpt-4', label: 'GPT-4' },
                    { name: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' }
                ]
            },
            {
                name: 'anthropic',
                models: [
                    { name: 'claude-3-opus', label: 'Claude 3 Opus' }
                ]
            }
        ],
        llm: [
            {
                name: 'openai',
                models: [{ name: 'gpt-4', label: 'GPT-4' }]
            }
        ],
        embedding: [
            {
                name: 'openai',
                models: [{ name: 'text-embedding-ada-002', label: 'Ada 002' }]
            }
        ]
    }

    beforeEach(() => {
        vi.clearAllMocks()
        delete process.env.MODEL_LIST_CONFIG_JSON
    })

    describe('MODEL_TYPE enum', () => {
        it('should have correct values', () => {
            expect(MODEL_TYPE.CHAT).toBe('chat')
            expect(MODEL_TYPE.LLM).toBe('llm')
            expect(MODEL_TYPE.EMBEDDING).toBe('embedding')
        })
    })

    describe('getModels', () => {
        it('should fetch models from URL when MODEL_LIST_CONFIG_JSON is a URL', async () => {
            process.env.MODEL_LIST_CONFIG_JSON = 'https://example.com/models.json'
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const models = await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(models).toEqual(mockModelsData.chat[0].models)
            expect(axios.get).toHaveBeenCalledWith('https://example.com/models.json')
        })

        it('should fetch models from local file when MODEL_LIST_CONFIG_JSON is a file path', async () => {
            const filePath = '/path/to/models.json'
            process.env.MODEL_LIST_CONFIG_JSON = filePath
            vi.mocked(fs.existsSync).mockReturnValue(true)
            vi.mocked(fs.promises.readFile).mockResolvedValue(JSON.stringify(mockModelsData))

            const models = await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(models).toEqual(mockModelsData.chat[0].models)
        })

        it('should fallback to default models.json on error', async () => {
            process.env.MODEL_LIST_CONFIG_JSON = 'https://example.com/models.json'
            vi.mocked(axios.get).mockRejectedValue(new Error('Network error'))
            vi.mocked(fs.existsSync).mockReturnValue(true)
            vi.mocked(fs.promises.readFile).mockResolvedValue(JSON.stringify(mockModelsData))

            const models = await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(models).toEqual(mockModelsData.chat[0].models)
        })

        it('should use default GitHub URL when MODEL_LIST_CONFIG_JSON is not set', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(axios.get).toHaveBeenCalledWith(
                expect.stringContaining('FlowiseAI/Flowise')
            )
        })

        it('should return models for different categories', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const chatModels = await getModels(MODEL_TYPE.CHAT, 'openai')
            const llmModels = await getModels(MODEL_TYPE.LLM, 'openai')
            const embeddingModels = await getModels(MODEL_TYPE.EMBEDDING, 'openai')

            expect(chatModels).toHaveLength(2)
            expect(llmModels).toHaveLength(1)
            expect(embeddingModels).toHaveLength(1)
        })

        it('should throw error when provider not found', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            await expect(
                getModels(MODEL_TYPE.CHAT, 'nonexistent')
            ).rejects.toThrow('Error: getModels')
        })
    })

    describe('getRegions', () => {
        const mockModelsWithRegions = {
            chat: [
                {
                    name: 'aws',
                    regions: [
                        { name: 'us-east-1', label: 'US East 1' },
                        { name: 'eu-west-1', label: 'EU West 1' }
                    ]
                }
            ]
        }

        it('should return regions for a provider', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsWithRegions
            })

            const regions = await getRegions(MODEL_TYPE.CHAT, 'aws')

            expect(regions).toHaveLength(2)
            expect(regions[0].name).toBe('us-east-1')
        })

        it('should throw error when provider not found', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsWithRegions
            })

            await expect(
                getRegions(MODEL_TYPE.CHAT, 'nonexistent')
            ).rejects.toThrow('Error: getRegions')
        })

        it('should fallback to default file on error', async () => {
            vi.mocked(axios.get).mockRejectedValue(new Error('Network error'))
            vi.mocked(fs.existsSync).mockReturnValue(true)
            vi.mocked(fs.promises.readFile).mockResolvedValue(JSON.stringify(mockModelsWithRegions))

            const regions = await getRegions(MODEL_TYPE.CHAT, 'aws')

            expect(regions).toHaveLength(2)
        })
    })

    describe('getModelConfigByModelName', () => {
        it('should return specific model config', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const modelConfig = await getModelConfigByModelName(
                MODEL_TYPE.CHAT,
                'openai',
                'gpt-4'
            )

            expect(modelConfig).toBeDefined()
            expect(modelConfig?.name).toBe('gpt-4')
        })

        it('should return undefined when provider not found', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const modelConfig = await getModelConfigByModelName(
                MODEL_TYPE.CHAT,
                'nonexistent',
                'gpt-4'
            )

            expect(modelConfig).toBeUndefined()
        })

        it('should return undefined when model not found', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const modelConfig = await getModelConfigByModelName(
                MODEL_TYPE.CHAT,
                'openai',
                'nonexistent-model'
            )

            expect(modelConfig).toBeUndefined()
        })

        it('should handle case-insensitive provider matching', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const modelConfig = await getModelConfigByModelName(
                MODEL_TYPE.CHAT,
                'OpenAI',
                'gpt-4'
            )

            expect(modelConfig).toBeDefined()
            expect(modelConfig?.name).toBe('gpt-4')
        })

        it('should work with different model categories', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const embeddingConfig = await getModelConfigByModelName(
                MODEL_TYPE.EMBEDDING,
                'openai',
                'text-embedding-ada-002'
            )

            expect(embeddingConfig).toBeDefined()
            expect(embeddingConfig?.name).toBe('text-embedding-ada-002')
        })
    })

    describe('error handling', () => {
        it('should handle invalid JSON in local file', async () => {
            const filePath = '/path/to/invalid.json'
            process.env.MODEL_LIST_CONFIG_JSON = filePath
            vi.mocked(fs.existsSync).mockReturnValue(true)
            vi.mocked(fs.promises.readFile).mockResolvedValue('invalid json')
            vi.mocked(fs.existsSync).mockImplementation((path: any) => {
                if (path.includes('models.json')) return true
                return false
            })
            vi.mocked(fs.promises.readFile).mockImplementation((path: any) => {
                if (path === filePath) return Promise.resolve('invalid json')
                return Promise.resolve(JSON.stringify(mockModelsData))
            })

            const models = await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(models).toBeDefined()
        })

        it('should handle HTTP error status', async () => {
            process.env.MODEL_LIST_CONFIG_JSON = 'https://example.com/models.json'
            vi.mocked(axios.get).mockResolvedValue({
                status: 404,
                data: null
            })
            vi.mocked(fs.existsSync).mockReturnValue(true)
            vi.mocked(fs.promises.readFile).mockResolvedValue(JSON.stringify(mockModelsData))

            const models = await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(models).toBeDefined()
        })

        it('should handle missing data in response', async () => {
            process.env.MODEL_LIST_CONFIG_JSON = 'https://example.com/models.json'
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: null
            })
            vi.mocked(fs.existsSync).mockReturnValue(true)
            vi.mocked(fs.promises.readFile).mockResolvedValue(JSON.stringify(mockModelsData))

            const models = await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(models).toBeDefined()
        })
    })

    describe('edge cases', () => {
        it('should handle empty models array', async () => {
            const emptyModelsData = {
                chat: [
                    {
                        name: 'openai',
                        models: []
                    }
                ]
            }
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: emptyModelsData
            })

            const models = await getModels(MODEL_TYPE.CHAT, 'openai')

            expect(models).toEqual([])
        })

        it('should handle undefined provider parameter', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const modelConfig = await getModelConfigByModelName(
                MODEL_TYPE.CHAT,
                undefined,
                'gpt-4'
            )

            expect(modelConfig).toBeUndefined()
        })

        it('should handle undefined model name parameter', async () => {
            vi.mocked(axios.get).mockResolvedValue({
                status: 200,
                data: mockModelsData
            })

            const modelConfig = await getModelConfigByModelName(
                MODEL_TYPE.CHAT,
                'openai',
                undefined
            )

            expect(modelConfig).toBeUndefined()
        })
    })
})
