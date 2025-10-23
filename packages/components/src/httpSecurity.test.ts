import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { isDeniedIP, checkDenyList, secureFetch, secureAxiosRequest } from './httpSecurity'
import dns from 'dns/promises'
import axios from 'axios'
import fetch from 'node-fetch'

// Mock modules
vi.mock('dns/promises')
vi.mock('axios')
vi.mock('node-fetch')

describe('httpSecurity', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        delete process.env.HTTP_DENY_LIST
    })

    afterEach(() => {
        delete process.env.HTTP_DENY_LIST
    })

    describe('isDeniedIP', () => {
        describe('Exact IP matching', () => {
            it('should throw error for denied IPv4 address', () => {
                expect(() => isDeniedIP('192.168.1.1', ['192.168.1.1'])).toThrow('Access to this host is denied by policy.')
            })

            it('should throw error for denied IPv6 address', () => {
                expect(() => isDeniedIP('2001:db8::1', ['2001:db8::1'])).toThrow('Access to this host is denied by policy.')
            })

            it('should not throw for allowed IPv4 address', () => {
                expect(() => isDeniedIP('192.168.1.1', ['192.168.1.2'])).not.toThrow()
            })

            it('should not throw for allowed IPv6 address', () => {
                expect(() => isDeniedIP('2001:db8::1', ['2001:db8::2'])).not.toThrow()
            })

            it('should handle empty deny list', () => {
                expect(() => isDeniedIP('192.168.1.1', [])).not.toThrow()
            })
        })

        describe('CIDR range matching', () => {
            describe('IPv4 CIDR', () => {
                it('should deny IP in /24 CIDR range', () => {
                    expect(() => isDeniedIP('192.168.1.100', ['192.168.1.0/24'])).toThrow(
                        'Access to this host is denied by policy.'
                    )
                })

                it('should deny IP in /16 CIDR range', () => {
                    expect(() => isDeniedIP('192.168.50.1', ['192.168.0.0/16'])).toThrow(
                        'Access to this host is denied by policy.'
                    )
                })

                it('should deny IP in /8 CIDR range', () => {
                    expect(() => isDeniedIP('10.50.100.200', ['10.0.0.0/8'])).toThrow('Access to this host is denied by policy.')
                })

                it('should allow IP outside CIDR range', () => {
                    expect(() => isDeniedIP('192.169.1.1', ['192.168.0.0/16'])).not.toThrow()
                })

                it('should deny private network ranges', () => {
                    expect(() => isDeniedIP('10.0.0.1', ['10.0.0.0/8'])).toThrow('Access to this host is denied by policy.')
                    expect(() => isDeniedIP('172.16.0.1', ['172.16.0.0/12'])).toThrow('Access to this host is denied by policy.')
                    expect(() => isDeniedIP('192.168.0.1', ['192.168.0.0/16'])).toThrow('Access to this host is denied by policy.')
                })

                it('should deny localhost range', () => {
                    expect(() => isDeniedIP('127.0.0.1', ['127.0.0.0/8'])).toThrow('Access to this host is denied by policy.')
                    expect(() => isDeniedIP('127.0.0.100', ['127.0.0.0/8'])).toThrow('Access to this host is denied by policy.')
                })

                it('should deny link-local addresses', () => {
                    expect(() => isDeniedIP('169.254.1.1', ['169.254.0.0/16'])).toThrow('Access to this host is denied by policy.')
                })
            })

            describe('IPv6 CIDR', () => {
                it('should deny IP in IPv6 /64 CIDR range', () => {
                    expect(() => isDeniedIP('2001:db8::1234', ['2001:db8::/64'])).toThrow(
                        'Access to this host is denied by policy.'
                    )
                })

                it('should allow IP outside IPv6 CIDR range', () => {
                    expect(() => isDeniedIP('2001:db9::1', ['2001:db8::/64'])).not.toThrow()
                })

                it('should deny IPv6 localhost', () => {
                    expect(() => isDeniedIP('::1', ['::1/128'])).toThrow('Access to this host is denied by policy.')
                })

                it('should deny IPv6 link-local addresses', () => {
                    expect(() => isDeniedIP('fe80::1', ['fe80::/10'])).toThrow('Access to this host is denied by policy.')
                })
            })

            describe('Mixed IP versions', () => {
                it('should not match IPv4 against IPv6 CIDR', () => {
                    expect(() => isDeniedIP('192.168.1.1', ['2001:db8::/64'])).not.toThrow()
                })

                it('should not match IPv6 against IPv4 CIDR', () => {
                    expect(() => isDeniedIP('2001:db8::1', ['192.168.0.0/16'])).not.toThrow()
                })
            })
        })

        describe('Multiple deny list entries', () => {
            it('should check all entries in deny list', () => {
                const denyList = ['192.168.1.0/24', '10.0.0.0/8', '172.16.0.1']
                expect(() => isDeniedIP('192.168.1.50', denyList)).toThrow('Access to this host is denied by policy.')
                expect(() => isDeniedIP('10.5.5.5', denyList)).toThrow('Access to this host is denied by policy.')
                expect(() => isDeniedIP('172.16.0.1', denyList)).toThrow('Access to this host is denied by policy.')
                expect(() => isDeniedIP('8.8.8.8', denyList)).not.toThrow()
            })
        })

        describe('Edge cases', () => {
            it('should handle /32 CIDR (single IP)', () => {
                expect(() => isDeniedIP('192.168.1.1', ['192.168.1.1/32'])).toThrow('Access to this host is denied by policy.')
                expect(() => isDeniedIP('192.168.1.2', ['192.168.1.1/32'])).not.toThrow()
            })

            it('should handle /0 CIDR (all IPs)', () => {
                expect(() => isDeniedIP('1.2.3.4', ['0.0.0.0/0'])).toThrow('Access to this host is denied by policy.')
            })
        })
    })

    describe('checkDenyList', () => {
        beforeEach(() => {
            vi.mocked(dns.lookup).mockResolvedValue([])
        })

        describe('No deny list configured', () => {
            it('should allow any URL when HTTP_DENY_LIST is not set', async () => {
                await expect(checkDenyList('http://example.com')).resolves.not.toThrow()
            })

            it('should allow any URL when HTTP_DENY_LIST is empty string', async () => {
                process.env.HTTP_DENY_LIST = ''
                await expect(checkDenyList('http://example.com')).resolves.not.toThrow()
            })
        })

        describe('Direct IP URLs', () => {
            it('should deny URL with denied IPv4 address', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                await expect(checkDenyList('http://192.168.1.1/api')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should handle IPv6 address via DNS lookup (hostname includes brackets)', async () => {
                // Note: URL hostname for IPv6 includes brackets [::1], which ipaddr.isValid() doesn't recognize
                // So it falls through to DNS lookup path
                process.env.HTTP_DENY_LIST = '::1'
                vi.mocked(dns.lookup).mockResolvedValue([{ address: '::1', family: 6 }])
                await expect(checkDenyList('http://[::1]/api')).rejects.toThrow('Access to this host is denied by policy.')
            })

            it('should deny URL with IP in CIDR range', async () => {
                process.env.HTTP_DENY_LIST = '192.168.0.0/16'
                await expect(checkDenyList('http://192.168.50.1/api')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should allow URL with IP not in deny list', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                await expect(checkDenyList('http://8.8.8.8/api')).resolves.not.toThrow()
            })
        })

        describe('Hostname DNS resolution', () => {
            it('should deny hostname that resolves to denied IP', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                vi.mocked(dns.lookup).mockResolvedValue([{ address: '192.168.1.1', family: 4 }])

                await expect(checkDenyList('http://internal.example.com')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should deny hostname if any resolved IP is denied', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                vi.mocked(dns.lookup).mockResolvedValue([
                    { address: '8.8.8.8', family: 4 },
                    { address: '192.168.1.1', family: 4 }
                ])

                await expect(checkDenyList('http://multi-ip.example.com')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should allow hostname that resolves to allowed IPs', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                vi.mocked(dns.lookup).mockResolvedValue([{ address: '8.8.8.8', family: 4 }])

                await expect(checkDenyList('http://external.example.com')).resolves.not.toThrow()
            })

            it('should check all resolved addresses against CIDR ranges', async () => {
                process.env.HTTP_DENY_LIST = '10.0.0.0/8'
                vi.mocked(dns.lookup).mockResolvedValue([
                    { address: '8.8.8.8', family: 4 },
                    { address: '10.50.100.200', family: 4 }
                ])

                await expect(checkDenyList('http://mixed.example.com')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })
        })

        describe('Multiple deny list entries', () => {
            it('should parse comma-separated deny list', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1, 10.0.0.0/8, 172.16.0.1'
                vi.mocked(dns.lookup).mockResolvedValue([{ address: '10.5.5.5', family: 4 }])

                await expect(checkDenyList('http://internal.example.com')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should handle whitespace in deny list', async () => {
                process.env.HTTP_DENY_LIST = ' 192.168.1.1 ,  10.0.0.0/8  '
                vi.mocked(dns.lookup).mockResolvedValue([{ address: '192.168.1.1', family: 4 }])

                await expect(checkDenyList('http://internal.example.com')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })
        })

        describe('URL parsing edge cases', () => {
            it('should handle URLs with ports', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                await expect(checkDenyList('http://192.168.1.1:8080/api')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should handle HTTPS URLs', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                await expect(checkDenyList('https://192.168.1.1/api')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should handle URLs with paths and query strings', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'
                await expect(checkDenyList('http://192.168.1.1/path/to/api?key=value')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })
        })
    })

    describe('secureFetch', () => {
        beforeEach(() => {
            delete process.env.HTTP_DENY_LIST
            vi.mocked(fetch).mockClear()
        })

        describe('Basic fetch operations', () => {
            it('should successfully fetch allowed URL', async () => {
                const mockResponse = {
                    status: 200,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }
                vi.mocked(fetch).mockResolvedValue(mockResponse as any)

                const response = await secureFetch('http://example.com')
                expect(response.status).toBe(200)
                expect(fetch).toHaveBeenCalledWith('http://example.com', expect.objectContaining({ redirect: 'manual' }))
            })

            it('should pass through request options', async () => {
                const mockResponse = {
                    status: 200,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }
                vi.mocked(fetch).mockResolvedValue(mockResponse as any)

                const options = { method: 'POST', headers: { 'Content-Type': 'application/json' } }
                await secureFetch('http://example.com', options)

                expect(fetch).toHaveBeenCalledWith(
                    'http://example.com',
                    expect.objectContaining({
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        redirect: 'manual'
                    })
                )
            })

            it('should deny request to denied URL', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'

                await expect(secureFetch('http://192.168.1.1/api')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
                expect(fetch).not.toHaveBeenCalled()
            })
        })

        describe('Redirect handling', () => {
            it('should follow valid redirect', async () => {
                process.env.HTTP_DENY_LIST = ''

                const redirect1 = {
                    status: 302,
                    headers: { get: vi.fn().mockReturnValue('http://redirect.com') }
                }
                const redirect2 = {
                    status: 200,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }

                vi.mocked(fetch).mockResolvedValueOnce(redirect1 as any).mockResolvedValueOnce(redirect2 as any)

                const response = await secureFetch('http://example.com')
                expect(response.status).toBe(200)
                expect(fetch).toHaveBeenCalledTimes(2)
            })

            it('should deny redirect to denied URL', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'

                const redirect1 = {
                    status: 302,
                    headers: { get: vi.fn().mockReturnValue('http://192.168.1.1/malicious') }
                }

                vi.mocked(fetch).mockResolvedValueOnce(redirect1 as any)

                await expect(secureFetch('http://example.com')).rejects.toThrow('Access to this host is denied by policy.')
            })

            it('should handle relative redirects', async () => {
                const redirect1 = {
                    status: 302,
                    headers: { get: vi.fn().mockReturnValue('/new-path') }
                }
                const redirect2 = {
                    status: 200,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }

                vi.mocked(fetch).mockResolvedValueOnce(redirect1 as any).mockResolvedValueOnce(redirect2 as any)

                await secureFetch('http://example.com/old-path')
                expect(fetch).toHaveBeenNthCalledWith(2, 'http://example.com/new-path', expect.any(Object))
            })

            it('should throw error when max redirects exceeded', async () => {
                const redirect = {
                    status: 302,
                    headers: { get: vi.fn().mockReturnValue('http://example.com/redirect') }
                }

                vi.mocked(fetch).mockResolvedValue(redirect as any)

                await expect(secureFetch('http://example.com', undefined, 2)).rejects.toThrow('Too many redirects')
            })

            it('should handle redirect without location header', async () => {
                const redirect = {
                    status: 302,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }

                vi.mocked(fetch).mockResolvedValue(redirect as any)

                const response = await secureFetch('http://example.com')
                expect(response.status).toBe(302)
            })

            it('should change POST to GET on 303 redirect', async () => {
                const redirect = {
                    status: 303,
                    headers: { get: vi.fn().mockReturnValue('http://example.com/redirected') }
                }
                const finalResponse = {
                    status: 200,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }

                vi.mocked(fetch).mockResolvedValueOnce(redirect as any).mockResolvedValueOnce(finalResponse as any)

                await secureFetch('http://example.com', { method: 'POST', body: 'data' })

                expect(fetch).toHaveBeenNthCalledWith(
                    2,
                    'http://example.com/redirected',
                    expect.objectContaining({
                        method: 'GET',
                        body: undefined
                    })
                )
            })

            it('should change POST to GET on 302 redirect', async () => {
                const redirect = {
                    status: 302,
                    headers: { get: vi.fn().mockReturnValue('http://example.com/redirected') }
                }
                const finalResponse = {
                    status: 200,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }

                vi.mocked(fetch).mockResolvedValueOnce(redirect as any).mockResolvedValueOnce(finalResponse as any)

                await secureFetch('http://example.com', { method: 'POST', body: 'data' })

                expect(fetch).toHaveBeenNthCalledWith(
                    2,
                    'http://example.com/redirected',
                    expect.objectContaining({
                        method: 'GET',
                        body: undefined
                    })
                )
            })

            it('should preserve GET method on redirects', async () => {
                const redirect = {
                    status: 302,
                    headers: { get: vi.fn().mockReturnValue('http://example.com/redirected') }
                }
                const finalResponse = {
                    status: 200,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }

                vi.mocked(fetch).mockResolvedValueOnce(redirect as any).mockResolvedValueOnce(finalResponse as any)

                await secureFetch('http://example.com', { method: 'GET' })

                expect(fetch).toHaveBeenNthCalledWith(
                    2,
                    'http://example.com/redirected',
                    expect.objectContaining({
                        method: 'GET'
                    })
                )
            })
        })

        describe('Non-redirect responses', () => {
            it('should return 4xx responses directly', async () => {
                const errorResponse = {
                    status: 404,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }
                vi.mocked(fetch).mockResolvedValue(errorResponse as any)

                const response = await secureFetch('http://example.com')
                expect(response.status).toBe(404)
                expect(fetch).toHaveBeenCalledTimes(1)
            })

            it('should return 5xx responses directly', async () => {
                const errorResponse = {
                    status: 500,
                    headers: { get: vi.fn().mockReturnValue(null) }
                }
                vi.mocked(fetch).mockResolvedValue(errorResponse as any)

                const response = await secureFetch('http://example.com')
                expect(response.status).toBe(500)
                expect(fetch).toHaveBeenCalledTimes(1)
            })
        })
    })

    describe('secureAxiosRequest', () => {
        beforeEach(() => {
            delete process.env.HTTP_DENY_LIST
            vi.mocked(axios).mockClear()
        })

        describe('Basic request operations', () => {
            it('should successfully make allowed request', async () => {
                const mockResponse = { status: 200, data: 'success', headers: {} }
                vi.mocked(axios).mockResolvedValue(mockResponse)

                const response = await secureAxiosRequest({ url: 'http://example.com' })
                expect(response.status).toBe(200)
                expect(axios).toHaveBeenCalledWith(expect.objectContaining({ url: 'http://example.com', maxRedirects: 0 }))
            })

            it('should deny request to denied URL', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'

                await expect(secureAxiosRequest({ url: 'http://192.168.1.1/api' })).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
                expect(axios).not.toHaveBeenCalled()
            })

            it('should pass through axios config options', async () => {
                const mockResponse = { status: 200, data: 'success', headers: {} }
                vi.mocked(axios).mockResolvedValue(mockResponse)

                const config = {
                    url: 'http://example.com',
                    method: 'POST' as const,
                    headers: { 'Content-Type': 'application/json' },
                    data: { key: 'value' }
                }

                await secureAxiosRequest(config)
                expect(axios).toHaveBeenCalledWith(expect.objectContaining({ ...config, maxRedirects: 0 }))
            })
        })

        describe('Redirect handling', () => {
            it('should follow valid redirect', async () => {
                const redirect = { status: 302, headers: { location: 'http://redirect.com' } }
                const final = { status: 200, data: 'success', headers: {} }

                vi.mocked(axios).mockResolvedValueOnce(redirect as any).mockResolvedValueOnce(final as any)

                const response = await secureAxiosRequest({ url: 'http://example.com' })
                expect(response.status).toBe(200)
                expect(axios).toHaveBeenCalledTimes(2)
            })

            it('should deny redirect to denied URL', async () => {
                process.env.HTTP_DENY_LIST = '192.168.1.1'

                const redirect = { status: 302, headers: { location: 'http://192.168.1.1/malicious' } }
                vi.mocked(axios).mockResolvedValueOnce(redirect as any)

                await expect(secureAxiosRequest({ url: 'http://example.com' })).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should handle relative redirects', async () => {
                const redirect = { status: 302, headers: { location: '/new-path' } }
                const final = { status: 200, data: 'success', headers: {} }

                vi.mocked(axios).mockResolvedValueOnce(redirect as any).mockResolvedValueOnce(final as any)

                await secureAxiosRequest({ url: 'http://example.com/old-path' })
                expect(axios).toHaveBeenNthCalledWith(
                    2,
                    expect.objectContaining({ url: 'http://example.com/new-path' })
                )
            })

            it('should throw error when max redirects exceeded', async () => {
                const redirect = { status: 302, headers: { location: 'http://example.com/loop' } }
                vi.mocked(axios).mockResolvedValue(redirect as any)

                await expect(secureAxiosRequest({ url: 'http://example.com' }, 2)).rejects.toThrow('Too many redirects')
            })

            it('should change POST to GET on 303 redirect', async () => {
                const redirect = { status: 303, headers: { location: 'http://example.com/redirected' } }
                const final = { status: 200, data: 'success', headers: {} }

                vi.mocked(axios).mockResolvedValueOnce(redirect as any).mockResolvedValueOnce(final as any)

                await secureAxiosRequest({ url: 'http://example.com', method: 'POST', data: { key: 'value' } })

                const secondCall = vi.mocked(axios).mock.calls[1][0]
                expect(secondCall.url).toBe('http://example.com/redirected')
                expect(secondCall.method).toBe('GET')
                expect(secondCall.data).toBeUndefined()
            })

            it('should handle redirect error responses', async () => {
                const redirectError = {
                    response: {
                        status: 302,
                        headers: { location: 'http://redirect.com' }
                    }
                }
                const final = { status: 200, data: 'success', headers: {} }

                vi.mocked(axios)
                    .mockRejectedValueOnce(redirectError as any)
                    .mockResolvedValueOnce(final as any)

                const response = await secureAxiosRequest({ url: 'http://example.com' })
                expect(response.status).toBe(200)
            })

            it('should propagate non-redirect errors', async () => {
                const error = new Error('Network error')
                vi.mocked(axios).mockRejectedValue(error)

                await expect(secureAxiosRequest({ url: 'http://example.com' })).rejects.toThrow('Network error')
            })
        })

        describe('Non-redirect responses', () => {
            it('should return 4xx responses directly', async () => {
                const errorResponse = { status: 404, data: 'Not found', headers: {} }
                vi.mocked(axios).mockResolvedValue(errorResponse as any)

                const response = await secureAxiosRequest({ url: 'http://example.com' })
                expect(response.status).toBe(404)
                expect(axios).toHaveBeenCalledTimes(1)
            })

            it('should return 5xx responses directly', async () => {
                const errorResponse = { status: 500, data: 'Server error', headers: {} }
                vi.mocked(axios).mockResolvedValue(errorResponse as any)

                const response = await secureAxiosRequest({ url: 'http://example.com' })
                expect(response.status).toBe(500)
                expect(axios).toHaveBeenCalledTimes(1)
            })
        })
    })

    describe('SSRF Protection Integration', () => {
        beforeEach(() => {
            vi.mocked(dns.lookup).mockResolvedValue([])
        })

        describe('Common SSRF attack vectors', () => {
            it('should block requests to localhost', async () => {
                process.env.HTTP_DENY_LIST = '127.0.0.0/8'
                await expect(checkDenyList('http://127.0.0.1')).rejects.toThrow('Access to this host is denied by policy.')
            })

            it('should block requests to private network ranges', async () => {
                process.env.HTTP_DENY_LIST = '192.168.0.0/16,10.0.0.0/8,172.16.0.0/12'
                await expect(checkDenyList('http://192.168.1.1')).rejects.toThrow('Access to this host is denied by policy.')
                await expect(checkDenyList('http://10.0.0.1')).rejects.toThrow('Access to this host is denied by policy.')
                await expect(checkDenyList('http://172.16.0.1')).rejects.toThrow('Access to this host is denied by policy.')
            })

            it('should block requests to link-local addresses', async () => {
                process.env.HTTP_DENY_LIST = '169.254.0.0/16'
                await expect(checkDenyList('http://169.254.169.254')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })

            it('should block hostnames that resolve to internal IPs', async () => {
                process.env.HTTP_DENY_LIST = '127.0.0.0/8'
                vi.mocked(dns.lookup).mockResolvedValue([{ address: '127.0.0.1', family: 4 }])

                await expect(checkDenyList('http://internal-only.attacker.com')).rejects.toThrow(
                    'Access to this host is denied by policy.'
                )
            })
        })
    })
})
