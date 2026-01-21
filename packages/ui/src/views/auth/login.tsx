import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// material-ui
import { BackdropLoader } from '@/ui-component/loading/BackdropLoader'

// project imports
import MainCard from '@/ui-component/cards/MainCard'

// API
import authApi from '@/api/auth'

// Hooks
import useApi from '@/hooks/useApi'

// store
import { loginSuccess } from '@/store/reducers/authSlice'
import { store } from '@/store'

// ==============================|| ResolveLoginPage ||============================== //

const ResolveLoginPage = () => {
    const resolveLogin = useApi(authApi.resolveLogin)
    const [loading, setLoading] = useState(false)
    const navigate = useNavigate()
    const location = useLocation()

    useEffect(() => {
        setLoading(false)
    }, [resolveLogin.error])

    useEffect(() => {
        resolveLogin.request({})
        setLoading(true)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        setLoading(false)
        if (resolveLogin.data) {
            // Check if response contains user data (Unblu JWT auth)
            if (resolveLogin.data.user) {
                store.dispatch(loginSuccess(resolveLogin.data.user))
                // Navigate to the originally requested path, or fall back to /chatflows
                const intendedPath = (location.state as { path?: string })?.path
                navigate(intendedPath || '/chatflows')
            } else if (resolveLogin.data.redirectUrl) {
                const redirectUrl = resolveLogin.data.redirectUrl
                // Traditional flow - redirect to login page
                // If the URL is relative (starts with /), use client-side navigation to respect basename
                if (redirectUrl.startsWith('/') && !redirectUrl.startsWith('//')) {
                    navigate(redirectUrl)
                } else {
                    window.location.href = redirectUrl
                }
            }
        }
    }, [resolveLogin.data, navigate, location.state])

    return (
        <>
            <MainCard maxWidth='md'>{loading && <BackdropLoader open={loading} />}</MainCard>
        </>
    )
}

export default ResolveLoginPage
