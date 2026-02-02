/**
 * Flattening module for ExecuteFlow node expansion
 *
 * This module provides utilities for expanding ExecuteFlow nodes before
 * graph compilation, resulting in a flat graph where all nodes are directly
 * visible to LangGraph.
 */

export { FlowFlattener, FlattenResult } from './FlowFlattener'
export {
    parseNodeId,
    buildPrefixedId,
    getParentExecuteFlowNodeId,
    isSubgraphNodeId,
    getPrefixPath,
    stripPrefixes,
    ParsedNodeId,
    NODE_ID_SEPARATOR
} from './nodeIdUtils'
