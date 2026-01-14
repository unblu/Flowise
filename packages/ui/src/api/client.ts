import axios from 'axios'
import { ErrorMessage } from '@/store/constant'
import { getProxyUrl } from '@/iframeBridge'
import AuthUtils from '@/utils/authUtils'

const apiClient = axios.create({
    headers: {
        'Content-type': 'application/json'
    },
    withCredentials: true
})

// Normalize a URL by removing consecutive slashes (except in protocol)
const normalizeUrl = (url: string): string => {
    // Split at protocol separator, normalize path, then rejoin
    const protocolMatch = url.match(/^(https?:\/\/)(.*)$/)
    if (protocolMatch) {
        return protocolMatch[1] + protocolMatch[2].replace(/\/+/g, '/')
    }
    return url.replace(/\/+/g, '/')
}

// Request interceptor: set baseURL dynamically on every request
apiClient.interceptors.request.use((config) => {
    const proxyUrl = getProxyUrl().replace(/\/+$/, '') // Remove trailing slashes
    const baseURL = normalizeUrl(`${proxyUrl}/api/v1`)
    config.baseURL = baseURL

    // Normalize the request URL as well to handle any double slashes
    if (config.url) {
        config.url = normalizeUrl(config.url)
    }

    console.debug('[API Client] Request interceptor:', {
        method: config.method?.toUpperCase(),
        url: config.url,
        baseURL: config.baseURL,
        fullUrl: `${config.baseURL}${config.url}`,
        proxyUrl
    })

    return config
})

apiClient.interceptors.response.use(
    function (response) {
        return response
    },
    async (error) => {
        if (error.response.status === 401) {
            // check if refresh is needed
            if (error.response.data.message === ErrorMessage.TOKEN_EXPIRED && error.response.data.retry === true) {
                const originalRequest = error.config
                // call api to get new token
                const refreshUrl = normalizeUrl(`${getProxyUrl().replace(/\/+$/, '')}/api/v1/auth/refreshToken`)
                const response = await axios.post(refreshUrl, {}, { withCredentials: true })
                if (response.data.id) {
                    // retry the original request
                    return apiClient.request(originalRequest)
                }
            }
            localStorage.removeItem('username')
            localStorage.removeItem('password')
            AuthUtils.removeCurrentUser()
        }

        return Promise.reject(error)
    }
)

export default apiClient
