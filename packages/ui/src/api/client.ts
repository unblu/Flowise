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

// Request interceptor: set baseURL dynamically on every request
apiClient.interceptors.request.use((config) => {
    const proxyUrl = getProxyUrl()
    config.baseURL = `${proxyUrl}/api/v1`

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
                const response = await axios.post(`${getProxyUrl()}/api/v1/auth/refreshToken`, {}, { withCredentials: true })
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
