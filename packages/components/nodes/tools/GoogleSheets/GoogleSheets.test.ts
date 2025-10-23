import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getCredentialData: vi.fn().mockResolvedValue({ access_token: 'test-token' }),
    getCredentialParam: vi.fn((param) => (param === 'access_token' ? 'test-token' : null)),
    refreshOAuth2Token: vi.fn((id, data) => Promise.resolve(data)),
    convertMultiOptionsToStringArray: vi.fn((input) => {
        if (Array.isArray(input)) return input
        if (typeof input === 'string') return [input]
        return []
    })
}))

vi.mock('./core', () => ({
    createGoogleSheetsTools: vi.fn((config) => [
        { name: 'sheets_tool_1', accessToken: config.accessToken },
        { name: 'sheets_tool_2', accessToken: config.accessToken }
    ])
}))

describe('GoogleSheets', () => {
    let nodeClass: any
    let GoogleSheets_Tools: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./GoogleSheets')
        GoogleSheets_Tools = module.nodeClass
        nodeClass = new GoogleSheets_Tools()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Google Sheets')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('googleSheetsTool')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('GoogleSheets')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('google-sheets.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Tools')
        })

        it('should have description about Google Sheets', () => {
            expect(nodeClass.description).toContain('Google Sheets')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses).toContain('Tool')
        })
    })

    describe('Credential Configuration', () => {
        it('should have credential configuration', () => {
            expect(nodeClass.credential).toBeDefined()
            expect(nodeClass.credential.name).toBe('credential')
        })

        it('should use googleSheetsOAuth2 credential', () => {
            expect(nodeClass.credential.credentialNames).toContain('googleSheetsOAuth2')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have sheetsType input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'sheetsType')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
        })

        it('should have 2 sheets type options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'sheetsType')
            expect(input.options).toHaveLength(2)
            expect(input.options.some((o: any) => o.name === 'spreadsheet')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'values')).toBe(true)
        })

        it('should have spreadsheetActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'spreadsheetActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have valuesActions input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'valuesActions')
            expect(input).toBeDefined()
            expect(input.type).toBe('multiOptions')
        })

        it('should have spreadsheet action options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'spreadsheetActions')
            expect(input.options.some((o: any) => o.name === 'createSpreadsheet')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'getSpreadsheet')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'updateSpreadsheet')).toBe(true)
        })

        it('should have values action options', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'valuesActions')
            expect(input.options.some((o: any) => o.name === 'getValues')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'updateValues')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'appendValues')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'clearValues')).toBe(true)
        })

        it('should have batch operations', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'valuesActions')
            expect(input.options.some((o: any) => o.name === 'batchGetValues')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'batchUpdateValues')).toBe(true)
            expect(input.options.some((o: any) => o.name === 'batchClearValues')).toBe(true)
        })

        it('should have show condition for spreadsheetActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'spreadsheetActions')
            expect(input.show).toBeDefined()
            expect(input.show.sheetsType).toContain('spreadsheet')
        })

        it('should have show condition for valuesActions', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'valuesActions')
            expect(input.show).toBeDefined()
            expect(input.show.sheetsType).toContain('values')
        })

        it('should have spreadsheetId input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'spreadsheetId')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })

        it('should have range input', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'range')
            expect(input).toBeDefined()
            expect(input.type).toBe('string')
        })

        it('should have valueInputOption with default', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'valueInputOption')
            expect(input).toBeDefined()
            expect(input.type).toBe('options')
            expect(input.default).toBe('USER_ENTERED')
        })

        it('should have valueRenderOption with default', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'valueRenderOption')
            expect(input).toBeDefined()
            expect(input.default).toBe('FORMATTED_VALUE')
        })

        it('should have majorDimension with default', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'majorDimension')
            expect(input).toBeDefined()
            expect(input.default).toBe('ROWS')
        })
    })

    describe('Initialization', () => {
        const mockOptions: ICommonObject = {
            chatflowid: 'test-flow'
        }

        it('should initialize with spreadsheet type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'spreadsheet',
                    spreadsheetActions: ['createSpreadsheet']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
            expect(tools.length).toBeGreaterThan(0)
        })

        it('should initialize with values type', async () => {
            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'values',
                    valuesActions: ['getValues']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', mockOptions)

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should throw error when no access token', async () => {
            const { getCredentialParam } = await import('../../../src/utils')
            ;(getCredentialParam as any).mockReturnValueOnce(null)

            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'spreadsheet',
                    spreadsheetActions: ['createSpreadsheet']
                },
                credential: 'cred-id'
            } as any

            await expect(nodeClass.init(nodeData, '', mockOptions)).rejects.toThrow('No access token')
        })

        it('should refresh OAuth2 token', async () => {
            const { refreshOAuth2Token } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'spreadsheet',
                    spreadsheetActions: ['getSpreadsheet']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(refreshOAuth2Token).toHaveBeenCalled()
        })

        it('should pass accessToken to createGoogleSheetsTools', async () => {
            const { createGoogleSheetsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'values',
                    valuesActions: ['getValues']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleSheetsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    accessToken: 'test-token'
                })
            )
        })

        it('should pass actions to createGoogleSheetsTools', async () => {
            const { createGoogleSheetsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'values',
                    valuesActions: ['getValues', 'updateValues']
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleSheetsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    actions: expect.any(Array)
                })
            )
        })

        it('should pass default parameters to createGoogleSheetsTools', async () => {
            const { createGoogleSheetsTools } = await import('./core')

            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'values',
                    valuesActions: ['updateValues'],
                    spreadsheetId: 'sheet-123',
                    range: 'A1:B10',
                    values: '[["A", "B"]]'
                },
                credential: 'cred-id'
            } as any

            await nodeClass.init(nodeData, '', mockOptions)

            expect(createGoogleSheetsTools).toHaveBeenCalledWith(
                expect.objectContaining({
                    defaultParams: expect.objectContaining({
                        spreadsheetId: 'sheet-123',
                        range: 'A1:B10',
                        values: '[["A", "B"]]'
                    })
                })
            )
        })
    })

    describe('Transform Node Inputs', () => {
        it('should transform common parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    spreadsheetId: 'sheet-123'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.spreadsheetId).toBe('sheet-123')
        })

        it('should transform spreadsheet parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    title: 'My Spreadsheet',
                    sheetCount: 3,
                    includeGridData: true
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.title).toBe('My Spreadsheet')
            expect(params.sheetCount).toBe(3)
            expect(params.includeGridData).toBe(true)
        })

        it('should transform values parameters', () => {
            const nodeData: INodeData = {
                inputs: {
                    range: 'A1:C10',
                    ranges: 'A1:B2,C1:D2',
                    values: '[["test"]]',
                    valueInputOption: 'RAW',
                    valueRenderOption: 'UNFORMATTED_VALUE'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.range).toBe('A1:C10')
            expect(params.ranges).toBe('A1:B2,C1:D2')
            expect(params.values).toBe('[["test"]]')
            expect(params.valueInputOption).toBe('RAW')
            expect(params.valueRenderOption).toBe('UNFORMATTED_VALUE')
        })

        it('should transform render options', () => {
            const nodeData: INodeData = {
                inputs: {
                    dateTimeRenderOption: 'SERIAL_NUMBER',
                    insertDataOption: 'INSERT_ROWS',
                    majorDimension: 'COLUMNS'
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.dateTimeRenderOption).toBe('SERIAL_NUMBER')
            expect(params.insertDataOption).toBe('INSERT_ROWS')
            expect(params.majorDimension).toBe('COLUMNS')
        })

        it('should handle missing parameters', () => {
            const nodeData: INodeData = {
                inputs: {}
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(Object.keys(params).length).toBe(0)
        })

        it('should handle false includeGridData value', () => {
            const nodeData: INodeData = {
                inputs: {
                    includeGridData: false
                }
            } as any

            const params = nodeClass.transformNodeInputsToToolArgs(nodeData)

            expect(params.includeGridData).toBe(false)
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
            expect(nodeClass.inputs).toBeDefined()
        })

        it('should have version as number', () => {
            expect(typeof nodeClass.version).toBe('number')
            expect(nodeClass.version).toBeGreaterThan(0)
        })

        it('should have non-empty description', () => {
            expect(nodeClass.description.length).toBeGreaterThan(0)
        })
    })

    describe('Edge Cases', () => {
        it('should have consistent naming convention', () => {
            expect(nodeClass.name).toMatch(/^[a-z][a-zA-Z0-9]*$/)
            expect(nodeClass.type).toMatch(/^[A-Z][a-zA-Z0-9]*$/)
        })

        it('should have proper input structure', () => {
            nodeClass.inputs.forEach((input: any) => {
                expect(input.label).toBeDefined()
                expect(input.name).toBeDefined()
                expect(input.type).toBeDefined()
            })
        })

        it('should handle empty actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'spreadsheet',
                    spreadsheetActions: []
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle all spreadsheet action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'spreadsheetActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('createSpreadsheet')
            expect(actionNames).toContain('getSpreadsheet')
            expect(actionNames).toContain('updateSpreadsheet')
        })

        it('should handle all values action types', () => {
            const input = nodeClass.inputs.find((i: any) => i.name === 'valuesActions')
            const actionNames = input.options.map((o: any) => o.name)

            expect(actionNames).toContain('getValues')
            expect(actionNames).toContain('updateValues')
            expect(actionNames).toContain('appendValues')
            expect(actionNames).toContain('clearValues')
            expect(actionNames).toContain('batchGetValues')
            expect(actionNames).toContain('batchUpdateValues')
            expect(actionNames).toContain('batchClearValues')
        })
    })

    describe('Integration', () => {
        it('should handle credential retrieval', async () => {
            const { getCredentialData } = await import('../../../src/utils')

            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'values',
                    valuesActions: ['getValues']
                },
                credential: 'cred-123'
            } as any

            await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(getCredentialData).toHaveBeenCalledWith('cred-123', expect.anything())
        })

        it('should create tools with access token', async () => {
            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'values',
                    valuesActions: ['updateValues']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            tools.forEach((tool: any) => {
                expect(tool.accessToken).toBe('test-token')
            })
        })

        it('should support multiple spreadsheet actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'spreadsheet',
                    spreadsheetActions: ['createSpreadsheet', 'getSpreadsheet', 'updateSpreadsheet']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should support multiple values actions', async () => {
            const nodeData: INodeData = {
                inputs: {
                    sheetsType: 'values',
                    valuesActions: ['getValues', 'updateValues', 'appendValues', 'batchGetValues']
                },
                credential: 'cred-id'
            } as any

            const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

            expect(Array.isArray(tools)).toBe(true)
        })

        it('should handle both sheet types', async () => {
            const types = ['spreadsheet', 'values']

            for (const type of types) {
                const actionsField = type === 'spreadsheet' ? 'spreadsheetActions' : 'valuesActions'
                const actions = type === 'spreadsheet' ? ['createSpreadsheet'] : ['getValues']

                const nodeData: INodeData = {
                    inputs: {
                        sheetsType: type,
                        [actionsField]: actions
                    },
                    credential: 'cred-id'
                } as any

                const tools = await nodeClass.init(nodeData, '', { chatflowid: 'test' })

                expect(Array.isArray(tools)).toBe(true)
            }
        })
    })
})
