import { Request } from 'express'
import { StatusCodes } from 'http-status-codes'
import { sanitizeNullBytes, sanitizeUser } from '../../src/utils/sanitize.util'
import { getPageAndLimitParams } from '../../src/utils/pagination'
import { getAllowedCorsOrigins, getAllowedIframeOrigins } from '../../src/utils/XSS'
import { User } from '../../src/enterprise/database/entities/user.entity'

export function utilsTest() {
    describe('Utils', () => {
        describe('sanitizeNullBytes', () => {
            it('should remove null bytes from strings', () => {
                const input = { text: 'hello\u0000world' }
                const result = sanitizeNullBytes(input)

                expect(result.text).toBe('helloworld')
            })

            it('should handle nested objects', () => {
                const input = {
                    level1: {
                        level2: {
                            text: 'test\u0000data'
                        }
                    }
                }
                const result = sanitizeNullBytes(input)

                expect(result.level1.level2.text).toBe('testdata')
            })

            it('should handle arrays', () => {
                const input = {
                    items: ['item1\u0000', 'item2\u0000', 'item3']
                }
                const result = sanitizeNullBytes(input)

                expect(result.items[0]).toBe('item1')
                expect(result.items[1]).toBe('item2')
                expect(result.items[2]).toBe('item3')
            })

            it('should handle mixed nested structures', () => {
                const input = {
                    users: [
                        {
                            name: 'John\u0000',
                            details: {
                                email: 'john@\u0000test.com'
                            }
                        }
                    ]
                }
                const result = sanitizeNullBytes(input)

                expect(result.users[0].name).toBe('John')
                expect(result.users[0].details.email).toBe('john@test.com')
            })

            it('should not modify non-string values', () => {
                const input = {
                    number: 123,
                    boolean: true,
                    nullValue: null,
                    undefinedValue: undefined
                }
                const result = sanitizeNullBytes(input)

                expect(result.number).toBe(123)
                expect(result.boolean).toBe(true)
                expect(result.nullValue).toBe(null)
                expect(result.undefinedValue).toBeUndefined()
            })
        })

        describe('sanitizeUser', () => {
            it('should remove sensitive fields from user object', () => {
                const user: Partial<User> = {
                    id: '123',
                    username: 'testuser',
                    email: 'test@example.com',
                    credential: 'secret-password',
                    tempToken: 'temp-token-123',
                    tokenExpiry: new Date()
                }

                const result = sanitizeUser(user)

                expect(result.id).toBe('123')
                expect(result.username).toBe('testuser')
                expect(result.email).toBe('test@example.com')
                expect(result.credential).toBeUndefined()
                expect(result.tempToken).toBeUndefined()
                expect(result.tokenExpiry).toBeUndefined()
            })

            it('should handle user object without sensitive fields', () => {
                const user: Partial<User> = {
                    id: '456',
                    username: 'anotheruser'
                }

                const result = sanitizeUser(user)

                expect(result.id).toBe('456')
                expect(result.username).toBe('anotheruser')
            })
        })

        describe('getPageAndLimitParams', () => {
            it('should return default values when no pagination params provided', () => {
                const req = {
                    query: {}
                } as unknown as Request

                const result = getPageAndLimitParams(req)

                expect(result.page).toBe(-1)
                expect(result.limit).toBe(-1)
            })

            it('should parse valid page and limit parameters', () => {
                const req = {
                    query: {
                        page: '2',
                        limit: '10'
                    }
                } as unknown as Request

                const result = getPageAndLimitParams(req)

                expect(result.page).toBe(2)
                expect(result.limit).toBe(10)
            })

            it('should throw error for negative page number', () => {
                const req = {
                    query: {
                        page: '-1'
                    }
                } as unknown as Request

                expect(() => getPageAndLimitParams(req)).toThrow(
                    expect.objectContaining({
                        statusCode: StatusCodes.PRECONDITION_FAILED,
                        message: expect.stringContaining('page cannot be negative')
                    })
                )
            })

            it('should throw error for negative limit number', () => {
                const req = {
                    query: {
                        limit: '-5'
                    }
                } as unknown as Request

                expect(() => getPageAndLimitParams(req)).toThrow(
                    expect.objectContaining({
                        statusCode: StatusCodes.PRECONDITION_FAILED,
                        message: expect.stringContaining('limit cannot be negative')
                    })
                )
            })

            it('should handle page without limit', () => {
                const req = {
                    query: {
                        page: '3'
                    }
                } as unknown as Request

                const result = getPageAndLimitParams(req)

                expect(result.page).toBe(3)
                expect(result.limit).toBe(-1)
            })

            it('should handle limit without page', () => {
                const req = {
                    query: {
                        limit: '20'
                    }
                } as unknown as Request

                const result = getPageAndLimitParams(req)

                expect(result.page).toBe(-1)
                expect(result.limit).toBe(20)
            })
        })

        describe('XSS Protection', () => {
            describe('getAllowedCorsOrigins', () => {
                it('should return default * when CORS_ORIGINS not set', () => {
                    const originalEnv = process.env.CORS_ORIGINS
                    delete process.env.CORS_ORIGINS

                    const result = getAllowedCorsOrigins()

                    expect(result).toBe('*')

                    // Restore
                    if (originalEnv) process.env.CORS_ORIGINS = originalEnv
                })

                it('should return configured CORS origins', () => {
                    const originalEnv = process.env.CORS_ORIGINS
                    process.env.CORS_ORIGINS = 'https://example.com,https://test.com'

                    const result = getAllowedCorsOrigins()

                    expect(result).toBe('https://example.com,https://test.com')

                    // Restore
                    if (originalEnv) {
                        process.env.CORS_ORIGINS = originalEnv
                    } else {
                        delete process.env.CORS_ORIGINS
                    }
                })
            })

            describe('getAllowedIframeOrigins', () => {
                it('should return default * when IFRAME_ORIGINS not set', () => {
                    const originalEnv = process.env.IFRAME_ORIGINS
                    delete process.env.IFRAME_ORIGINS

                    const result = getAllowedIframeOrigins()

                    expect(result).toBe('*')

                    // Restore
                    if (originalEnv) process.env.IFRAME_ORIGINS = originalEnv
                })

                it('should return configured iframe origins', () => {
                    const originalEnv = process.env.IFRAME_ORIGINS
                    process.env.IFRAME_ORIGINS = 'self'

                    const result = getAllowedIframeOrigins()

                    expect(result).toBe('self')

                    // Restore
                    if (originalEnv) {
                        process.env.IFRAME_ORIGINS = originalEnv
                    } else {
                        delete process.env.IFRAME_ORIGINS
                    }
                })
            })
        })
    })
}
