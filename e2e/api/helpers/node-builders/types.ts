/**
 * Shared types for node builders
 */

export interface Position {
    x: number
    y: number
}

export interface LLMModelConfig {
    model: string
    modelConfig: Record<string, unknown>
}

export interface FlowData {
    nodes: object[]
    edges: object[]
}
