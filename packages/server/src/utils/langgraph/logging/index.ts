/**
 * LangGraph Logging
 *
 * Centralized, structured logging for LangGraph operations
 *
 * Usage:
 *   import { lgLog, lgTimer } from './logging'
 *
 *   // Log events
 *   lgLog.graph.structure(nodes, edges, conditionals, terminals, context)
 *   lgLog.exec.nodeStart(nodeId, nodeType, nodeName, input, step, total, context)
 *   lgLog.state.snapshot('after_llm', state, nodeId, context)
 *
 *   // Performance timing
 *   const timer = lgTimer.start('llm_0')
 *   // ... execution ...
 *   lgLog.perf.nodeTiming('llm_0', 'LLM', timer.stop(), context)
 *
 * Environment Variables:
 *   LANGGRAPH_DEBUG=all                    - Enable all categories
 *   LANGGRAPH_DEBUG=graph,exec,state       - Enable specific categories
 *   LANGGRAPH_DEBUG=false                  - Disable (default)
 *   LANGGRAPH_DEBUG_MAX_STATE=10000        - Max state string length
 *   LANGGRAPH_DEBUG_MAX_MESSAGES=50        - Max messages to log
 *   LANGGRAPH_DEBUG_MAX_PREVIEW=200        - Max preview length
 */

// Re-export types
export * from './types'

// Re-export config utilities
export { isEnabled, isAnyEnabled, getConfig, resetConfig, classifyPerformance, ALL_CATEGORIES } from './config'

// Re-export formatter utilities
export { truncate, preview, sanitizeState, createBaseEvent, logEvent, safeKeys, safeLength } from './formatter'

// Re-export timer
export { Timer, lgTimer, createTimer } from './timer'

// Import event modules
import { graphEvents } from './events/graph'
import { stateEvents } from './events/state'
import { execEvents } from './events/exec'
import { routingEvents } from './events/routing'
import { varsEvents } from './events/vars'
import { interruptEvents } from './events/interrupt'
import { perfEvents } from './events/perf'

/**
 * Main logging interface
 *
 * All logging is conditional based on LANGGRAPH_DEBUG environment variable
 */
export const lgLog = {
    /**
     * Graph structure events
     * - structure: Full graph topology
     * - subgraph: Subgraph embedding
     * - buildStart/buildComplete: Build phase
     */
    graph: graphEvents,

    /**
     * State snapshot events
     * - snapshot: Full state dump
     * - change: State diff after node
     * - initial/final: Flow boundaries
     * - nodeOutputs: All node outputs map
     */
    state: stateEvents,

    /**
     * Execution trace events
     * - nodeStart/nodeComplete/nodeError: Node lifecycle
     * - flowStart/flowComplete: Flow lifecycle
     * - streamChunk: Streaming updates
     */
    exec: execEvents,

    /**
     * Routing decision events
     * - conditionEvaluated: Condition node decision
     * - loopIteration: Loop iteration status
     * - edgeTraversal: Edge taken
     * - pathMap: Available paths
     */
    routing: routingEvents,

    /**
     * Variable resolution events
     * - resolved: Successful resolution
     * - unresolved: Failed resolution
     * - resolveStart/resolveComplete: Resolution phase
     * - inputTransform: Before/after transform
     */
    vars: varsEvents,

    /**
     * Interrupt/Resume events
     * - interrupted: Interrupt triggered
     * - resumed: Resumed from interrupt
     * - checkpointSave/checkpointRestore: Checkpoint ops
     * - threadCached/threadRetrieved: Thread ID management
     * - actionSent: UI action sent
     */
    interrupt: interruptEvents,

    /**
     * Performance events
     * - nodeTiming: Individual node timing
     * - flowSummary: Full flow summary
     * - slowNodeWarning: Slow node alert
     * - graphCompilation: Build timing
     * - checkpointTiming: Checkpoint ops timing
     * - llmTiming: LLM-specific timing
     */
    perf: perfEvents
}

// Default export for convenience
export default lgLog
