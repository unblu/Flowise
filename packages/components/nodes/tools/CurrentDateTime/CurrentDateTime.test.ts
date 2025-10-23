import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock the dependencies
vi.mock('../CustomTool/core', () => ({
    DynamicStructuredTool: vi.fn().mockImplementation((config) => ({
        name: config.name,
        description: config.description,
        schema: config.schema,
        code: config.code
    }))
}))

describe('CurrentDateTime', () => {
    let nodeClass: any
    let CurrentDateTime_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./CurrentDateTime')
        CurrentDateTime_Tools = module.nodeClass
        nodeClass = new CurrentDateTime_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('CurrentDateTime')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('currentDateTime')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('CurrentDateTime')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('currentDateTime.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about date and time', () => {
            expect(nodeClass.description).toContain('date')
            expect(nodeClass.description).toContain('time')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include CurrentDateTime in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('CurrentDateTime')
        })

        it('should include Tool in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('Tool')
        })
    })

    describe('Initialization', () => {
        it('should initialize without parameters', async () => {
            const tool = await nodeClass.init()

            expect(tool).toBeDefined()
            expect(tool.name).toBe('current_date_time')
        })

        it('should create tool with correct name', async () => {
            const tool = await nodeClass.init()

            expect(tool.name).toBe('current_date_time')
        })

        it('should create tool with correct description', async () => {
            const tool = await nodeClass.init()

            expect(tool.description).toBe('Useful to get current day, date and time.')
        })

        it('should create tool with empty schema', async () => {
            const tool = await nodeClass.init()

            expect(tool.schema).toBeDefined()
        })

        it('should create tool with code function', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toBeDefined()
            expect(typeof tool.code).toBe('string')
        })
    })

    describe('Code Implementation', () => {
        it('should have code that creates a Date object', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('new Date()')
        })

        it('should have code that formats date', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('toISOString')
        })

        it('should have code that gets day of week', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('getDay()')
        })

        it('should have code that gets timezone', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('timeZone')
        })

        it('should have code that returns date field', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('date')
        })

        it('should have code that returns time field', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('time')
        })

        it('should have code that returns day field', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('day')
        })

        it('should have code that returns timezone field', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('timezone')
        })

        it('should have code that returns timezoneOffset field', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('timezoneOffset')
        })

        it('should have code that returns iso8601 field', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('iso8601')
        })

        it('should have code that returns unix_timestamp field', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('unix_timestamp')
        })

        it('should have code that formats YYYY-MM-DD date', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain("split('T')[0]")
        })

        it('should have code that formats HH:MM:SS time', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('toTimeString()')
        })

        it('should have code with day names array', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('Sunday')
            expect(tool.code).toContain('Monday')
        })

        it('should have code that calculates timezone offset', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('getTimezoneOffset')
        })

        it('should have code that pads timezone offset', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('padStart')
        })

        it('should have code that converts to Unix timestamp', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('getTime()')
            expect(tool.code).toContain('/ 1000')
        })
    })

    describe('Node Metadata', () => {
        it('should have all required metadata fields', () => {
            expect(nodeClass.label).toBeDefined()
            expect(nodeClass.name).toBeDefined()
            expect(nodeClass.version).toBeDefined()
            expect(nodeClass.type).toBeDefined()
            expect(nodeClass.icon).toBeDefined()
            expect(nodeClass.category).toBeDefined()
            expect(nodeClass.description).toBeDefined()
            expect(nodeClass.baseClasses).toBeDefined()
        })

        it('should have version as number', () => {
            expect(typeof nodeClass.version).toBe('number')
            expect(nodeClass.version).toBeGreaterThan(0)
        })

        it('should have non-empty description', () => {
            expect(nodeClass.description.length).toBeGreaterThan(0)
        })

        it('should not have inputs array', () => {
            expect(nodeClass.inputs).toBeUndefined()
        })
    })

    describe('Edge Cases', () => {
        it('should have consistent naming convention', () => {
            expect(nodeClass.name).toMatch(/^[a-z][a-zA-Z0-9]*$/)
            expect(nodeClass.type).toMatch(/^[A-Z][a-zA-Z0-9]*$/)
        })

        it('should use DynamicStructuredTool', async () => {
            const { DynamicStructuredTool } = await import('../CustomTool/core')

            await nodeClass.init()

            expect(DynamicStructuredTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: 'current_date_time',
                    description: 'Useful to get current day, date and time.'
                })
            )
        })

        it('should have code that uses Math.floor for Unix timestamp', async () => {
            const tool = await nodeClass.init()

            expect(tool.code).toContain('Math.floor')
        })

        it('should have code with empty schema object', async () => {
            const { DynamicStructuredTool } = await import('../CustomTool/core')

            await nodeClass.init()

            expect(DynamicStructuredTool).toHaveBeenCalledWith(
                expect.objectContaining({
                    schema: expect.any(Object)
                })
            )
        })

        it('should initialize successfully multiple times', async () => {
            const tool1 = await nodeClass.init()
            const tool2 = await nodeClass.init()

            expect(tool1).toBeDefined()
            expect(tool2).toBeDefined()
            expect(tool1.name).toBe(tool2.name)
        })
    })
})
