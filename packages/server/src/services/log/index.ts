/**
 * Log Service
 *
 * In Kubernetes deployments, logs are sent to stdout and should be
 * retrieved via your log aggregation system (e.g., kubectl logs, ELK, Loki, CloudWatch).
 *
 * This service provides a message indicating that file-based log viewing
 * is not available in stdout-only mode.
 */

const getLogs = async (startDate?: string, endDate?: string) => {
    return {
        message: 'Log viewing is not available in this deployment mode.',
        hint: 'Logs are sent to stdout. Use your Kubernetes log aggregation system (e.g., kubectl logs, ELK, Loki) to view logs.',
        requestedRange: {
            startDate: startDate || null,
            endDate: endDate || null
        }
    }
}

export default {
    getLogs
}
