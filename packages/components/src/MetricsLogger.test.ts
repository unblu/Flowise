import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MetricsLogger } from './MetricsLogger'
import { Run } from '@langchain/core/tracers/base'
import { Logger } from 'winston'

describe('MetricsLogger', () => {
    let mockLogger: Logger
    let metricsLogger: MetricsLogger

    beforeEach(() => {
        mockLogger = {
            verbose: vi.fn()
        } as any
        metricsLogger = new MetricsLogger(mockLogger, 'test-org')
    })

    describe('constructor', () => {
        it('should create instance with logger and orgId', () => {
            expect(metricsLogger.logger).toBe(mockLogger)
            expect(metricsLogger.orgId).toBe('test-org')
        })

        it('should create instance without orgId', () => {
            const logger = new MetricsLogger(mockLogger)
            expect(logger.orgId).toBeUndefined()
        })

        it('should have correct name', () => {
            expect(metricsLogger.name).toBe('console_callback_handler')
        })
    })

    describe('getParents', () => {
        it('should return empty array for run without parents', () => {
            const run = { id: 'run1', parent_run_id: undefined } as Run
            const parents = metricsLogger.getParents(run)
            expect(parents).toEqual([])
        })

        it('should return parents in order', () => {
            const parentRun = { id: 'parent', parent_run_id: undefined } as Run
            const childRun = { id: 'child', parent_run_id: 'parent' } as Run

            // Manually add to runMap
            metricsLogger['runMap'].set('parent', parentRun)

            const parents = metricsLogger.getParents(childRun)
            expect(parents).toHaveLength(1)
            expect(parents[0].id).toBe('parent')
        })

        it('should handle multiple levels of parents', () => {
            const grandparent = { id: 'grandparent', parent_run_id: undefined } as Run
            const parent = { id: 'parent', parent_run_id: 'grandparent' } as Run
            const child = { id: 'child', parent_run_id: 'parent' } as Run

            metricsLogger['runMap'].set('grandparent', grandparent)
            metricsLogger['runMap'].set('parent', parent)

            const parents = metricsLogger.getParents(child)
            expect(parents).toHaveLength(2)
            expect(parents[0].id).toBe('parent')
            expect(parents[1].id).toBe('grandparent')
        })
    })

    describe('getBreadcrumbs', () => {
        it('should generate breadcrumbs for single run', () => {
            const run = {
                id: 'run1',
                execution_order: 1,
                run_type: 'chain',
                name: 'TestChain',
                parent_run_id: undefined
            } as Run

            const breadcrumbs = metricsLogger.getBreadcrumbs(run)
            expect(breadcrumbs).toBe('1:chain:TestChain')
        })

        it('should generate breadcrumbs with parent', () => {
            const parent = {
                id: 'parent',
                execution_order: 1,
                run_type: 'chain',
                name: 'ParentChain',
                parent_run_id: undefined
            } as Run

            const child = {
                id: 'child',
                execution_order: 2,
                run_type: 'llm',
                name: 'ChildLLM',
                parent_run_id: 'parent'
            } as Run

            metricsLogger['runMap'].set('parent', parent)

            const breadcrumbs = metricsLogger.getBreadcrumbs(child)
            expect(breadcrumbs).toBe('1:chain:ParentChain > 2:llm:ChildLLM')
        })
    })

    describe('onChainStart', () => {
        it('should log chain start', () => {
            const run = {
                id: 'chain1',
                execution_order: 1,
                run_type: 'chain',
                name: 'TestChain',
                inputs: { query: 'test' }
            } as Run

            metricsLogger.onChainStart(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[test-org]')
            )
            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[chain/start]')
            )
        })
    })

    describe('onChainEnd', () => {
        it('should log chain end', () => {
            const run = {
                id: 'chain1',
                execution_order: 1,
                run_type: 'chain',
                name: 'TestChain',
                outputs: { result: 'success' },
                start_time: 1000,
                end_time: 2000
            } as Run

            metricsLogger.onChainEnd(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[chain/end]')
            )
            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('1.00s')
            )
        })
    })

    describe('onChainError', () => {
        it('should log chain error', () => {
            const run = {
                id: 'chain1',
                execution_order: 1,
                run_type: 'chain',
                name: 'TestChain',
                error: 'Test error',
                start_time: 1000,
                end_time: 2000
            } as Run

            metricsLogger.onChainError(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[chain/error]')
            )
        })
    })

    describe('onLLMStart', () => {
        it('should log LLM start with prompts', () => {
            const run = {
                id: 'llm1',
                execution_order: 1,
                run_type: 'llm',
                name: 'TestLLM',
                inputs: { prompts: ['  test prompt  '] }
            } as Run

            metricsLogger.onLLMStart(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[llm/start]')
            )
            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('test prompt')
            )
        })

        it('should log LLM start with other inputs', () => {
            const run = {
                id: 'llm1',
                execution_order: 1,
                run_type: 'llm',
                name: 'TestLLM',
                inputs: { text: 'test' }
            } as Run

            metricsLogger.onLLMStart(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[llm/start]')
            )
        })
    })

    describe('onLLMEnd', () => {
        it('should log LLM end', () => {
            const run = {
                id: 'llm1',
                execution_order: 1,
                run_type: 'llm',
                name: 'TestLLM',
                outputs: { text: 'response' },
                start_time: 1000,
                end_time: 2000
            } as Run

            metricsLogger.onLLMEnd(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[llm/end]')
            )
        })
    })

    describe('onLLMError', () => {
        it('should log LLM error', () => {
            const run = {
                id: 'llm1',
                execution_order: 1,
                run_type: 'llm',
                name: 'TestLLM',
                error: 'API error',
                start_time: 1000,
                end_time: 2000
            } as Run

            metricsLogger.onLLMError(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[llm/error]')
            )
        })
    })

    describe('onToolStart', () => {
        it('should log tool start', () => {
            const run = {
                id: 'tool1',
                execution_order: 1,
                run_type: 'tool',
                name: 'TestTool',
                inputs: { input: '  tool input  ' }
            } as Run

            metricsLogger.onToolStart(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[tool/start]')
            )
            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('tool input')
            )
        })

        it('should handle missing input', () => {
            const run = {
                id: 'tool1',
                execution_order: 1,
                run_type: 'tool',
                name: 'TestTool',
                inputs: {}
            } as Run

            metricsLogger.onToolStart(run)

            expect(mockLogger.verbose).toHaveBeenCalled()
        })
    })

    describe('onToolEnd', () => {
        it('should log tool end', () => {
            const run = {
                id: 'tool1',
                execution_order: 1,
                run_type: 'tool',
                name: 'TestTool',
                outputs: { output: '  tool output  ' },
                start_time: 1000,
                end_time: 2000
            } as Run

            metricsLogger.onToolEnd(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[tool/end]')
            )
            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('tool output')
            )
        })

        it('should handle missing output', () => {
            const run = {
                id: 'tool1',
                execution_order: 1,
                run_type: 'tool',
                name: 'TestTool',
                outputs: {},
                start_time: 1000,
                end_time: 2000
            } as Run

            metricsLogger.onToolEnd(run)

            expect(mockLogger.verbose).toHaveBeenCalled()
        })
    })

    describe('onToolError', () => {
        it('should log tool error', () => {
            const run = {
                id: 'tool1',
                execution_order: 1,
                run_type: 'tool',
                name: 'TestTool',
                error: 'Tool failed',
                start_time: 1000,
                end_time: 2000
            } as Run

            metricsLogger.onToolError(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[tool/error]')
            )
        })
    })

    describe('onAgentAction', () => {
        it('should log agent action', () => {
            const run = {
                id: 'agent1',
                execution_order: 1,
                run_type: 'agent',
                name: 'TestAgent',
                actions: [{ tool: 'search', toolInput: 'query' }]
            } as any

            metricsLogger.onAgentAction(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[agent/action]')
            )
        })
    })

    describe('persistRun', () => {
        it('should return resolved promise', async () => {
            const run = { id: 'test' } as Run
            await expect(metricsLogger['persistRun'](run)).resolves.toBeUndefined()
        })
    })

    describe('orgId in logs', () => {
        it('should include orgId when provided', () => {
            const run = {
                id: 'test',
                execution_order: 1,
                run_type: 'chain',
                name: 'Test',
                inputs: {}
            } as Run

            metricsLogger.onChainStart(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[test-org]')
            )
        })

        it('should handle undefined orgId', () => {
            const logger = new MetricsLogger(mockLogger)
            const run = {
                id: 'test',
                execution_order: 1,
                run_type: 'chain',
                name: 'Test',
                inputs: {}
            } as Run

            logger.onChainStart(run)

            expect(mockLogger.verbose).toHaveBeenCalledWith(
                expect.stringContaining('[undefined]')
            )
        })
    })
})
