import { getProxyUrl, isInIframe } from '@/iframeBridge'

/**
 * Extract basename from proxyUrl for React Router.
 *
 * When running behind a proxy (in iframe), the proxyUrl contains the full URL
 * including the path prefix. We need to extract just the path portion.
 *
 * Examples:
 * - proxyUrl: "https://server.com/app/aria-ui" → basename: "/app/aria-ui"
 * - proxyUrl: "https://server.com" → basename: ""
 * - proxyUrl: "http://localhost:8080" → basename: ""
 *
 * @returns The basename path for React Router
 */
export const getBasename = (): string => {
    // Only calculate dynamic basename when in iframe (proxy deployment)
    if (!isInIframe()) {
        return ''
    }

    try {
        const proxyUrl = getProxyUrl()
        const url = new URL(proxyUrl)
        // Remove trailing slash and return pathname
        const pathname = url.pathname.replace(/\/+$/, '')
        console.debug('[Config] getBasename:', { proxyUrl, pathname })
        return pathname || ''
    } catch (e) {
        console.warn('[Config] Failed to parse proxyUrl for basename:', e)
        return ''
    }
}

const config = {
    // basename: only at build time to set, and Don't add '/' at end off BASENAME for breadcrumbs, also Don't put only '/' use blank('') instead,
    // Now dynamically calculated via getBasename() for proxy deployments
    basename: '',
    defaultPath: '/chatflows',
    // You can specify multiple fallback fonts
    fontFamily: `'Inter', 'Roboto', 'Arial', sans-serif`,
    borderRadius: 12
}

export default config
