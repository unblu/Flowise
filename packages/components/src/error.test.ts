import { describe, it, expect } from 'vitest'
import { getErrorMessage } from './error'

describe('error', () => {
    describe('getErrorMessage', () => {
        it('should extract message from Error object', () => {
            const error = new Error('Test error message')
            expect(getErrorMessage(error)).toBe('Test error message')
        })

        it('should extract message from object with message property', () => {
            const error = { message: 'Custom error message' }
            expect(getErrorMessage(error)).toBe('Custom error message')
        })

        it('should handle string errors', () => {
            const error = 'Simple string error'
            expect(getErrorMessage(error)).toBe(JSON.stringify(error))
        })

        it('should handle number errors', () => {
            const error = 404
            expect(getErrorMessage(error)).toBe(JSON.stringify(error))
        })

        it('should handle boolean errors', () => {
            expect(getErrorMessage(true)).toBe(JSON.stringify(true))
            expect(getErrorMessage(false)).toBe(JSON.stringify(false))
        })

        it('should handle null', () => {
            expect(getErrorMessage(null)).toBe(JSON.stringify(null))
        })

        it('should handle undefined', () => {
            // JSON.stringify(undefined) returns undefined, Error constructor converts to empty string
            const result = getErrorMessage(undefined)
            expect(result).toBe('')
        })

        it('should handle plain objects without message', () => {
            const error = { code: 500, status: 'error' }
            expect(getErrorMessage(error)).toBe(JSON.stringify(error))
        })

        it('should handle arrays', () => {
            const error = ['error1', 'error2']
            expect(getErrorMessage(error)).toBe(JSON.stringify(error))
        })

        it('should handle circular references', () => {
            const error: any = { name: 'CircularError' }
            error.self = error
            const message = getErrorMessage(error)
            expect(typeof message).toBe('string')
            expect(message).toContain('[object Object]')
        })

        it('should handle nested objects with message', () => {
            const error = {
                message: 'Main error',
                details: {
                    code: 500,
                    info: 'Additional info'
                }
            }
            expect(getErrorMessage(error)).toBe('Main error')
        })

        it('should handle objects with non-string message property', () => {
            const error = { message: 123 }
            expect(getErrorMessage(error)).toBe(JSON.stringify(error))
        })

        it('should handle TypeError', () => {
            const error = new TypeError('Type error occurred')
            expect(getErrorMessage(error)).toBe('Type error occurred')
        })

        it('should handle RangeError', () => {
            const error = new RangeError('Range error occurred')
            expect(getErrorMessage(error)).toBe('Range error occurred')
        })

        it('should handle custom Error subclasses', () => {
            class CustomError extends Error {
                constructor(message: string) {
                    super(message)
                    this.name = 'CustomError'
                }
            }
            const error = new CustomError('Custom error occurred')
            expect(getErrorMessage(error)).toBe('Custom error occurred')
        })

        it('should handle empty string', () => {
            expect(getErrorMessage('')).toBe('""')
        })

        it('should handle Error with empty message', () => {
            const error = new Error('')
            expect(getErrorMessage(error)).toBe('')
        })

        it('should handle symbols', () => {
            const error = Symbol('test')
            const message = getErrorMessage(error)
            expect(typeof message).toBe('string')
        })

        it('should handle BigInt', () => {
            const error = BigInt(123)
            const message = getErrorMessage(error)
            expect(typeof message).toBe('string')
        })
    })
})
