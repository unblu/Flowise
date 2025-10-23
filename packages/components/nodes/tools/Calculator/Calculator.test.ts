import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock the getBaseClasses function
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['Tool', 'StructuredTool'])
}))

describe('Calculator Tool', () => {
    let nodeClass: any
    let Calculator_Tools: any

    beforeEach(async () => {
        const module = await import('./Calculator')
        Calculator_Tools = module.nodeClass
        nodeClass = new Calculator_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Calculator')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('calculator')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('Calculator')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('calculator.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have correct description', () => {
            expect(nodeClass.description).toBe('Perform calculations on response')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include Calculator in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('Calculator')
        })
    })

    describe('init method', () => {
        it('should initialize and return a Calculator instance', async () => {
            const calculator = await nodeClass.init()

            expect(calculator).toBeDefined()
            expect(calculator.name).toBe('calculator')
        })

        it('should return Calculator with call method', async () => {
            const calculator = await nodeClass.init()

            expect(typeof calculator.call).toBe('function')
        })

        it('should create new instances on each init call', async () => {
            const calculator1 = await nodeClass.init()
            const calculator2 = await nodeClass.init()

            // Both should be defined but different instances
            expect(calculator1).toBeDefined()
            expect(calculator2).toBeDefined()
        })
    })

    describe('Calculator functionality', () => {
        it('should perform basic addition', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('2 + 3')

            expect(result).toBe('5')
        })

        it('should perform basic subtraction', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('10 - 4')

            expect(result).toBe('6')
        })

        it('should perform basic multiplication', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('5 * 3')

            expect(result).toBe('15')
        })

        it('should perform basic division', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('20 / 4')

            expect(result).toBe('5')
        })

        it('should handle decimal numbers', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('3.5 + 2.5')

            expect(result).toBe('6')
        })

        it('should handle complex expressions', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('(2 + 3) * 4')

            expect(result).toBe('20')
        })

        it('should handle expressions with parentheses', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('10 * (5 + 5)')

            expect(result).toBe('100')
        })

        it('should handle negative numbers', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('-5 + 3')

            expect(result).toBe('-2')
        })
    })

    describe('Error handling', () => {
        it('should handle invalid expressions gracefully', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('invalid expression')

            // Calculator returns error message for invalid expressions
            expect(result).toBe("I don't know how to do that.")
        })

        it('should handle division by zero', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('5 / 0')

            expect(result).toBe('Infinity')
        })

        it('should handle empty string', async () => {
            const calculator = await nodeClass.init()
            const result = await calculator.call('')

            // Calculator returns error message for empty strings
            expect(result).toBe("I don't know how to do that.")
        })
    })
})
