import variablesService from '../../src/services/variables'
import { Variable } from '../../src/database/entities/Variable'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'

export function variablesServiceTest() {
    describe('Variables Service', () => {
        const fixtureManager = new FixtureManager('Variables Service')
        let testVariableId: string
        const testWorkspaceId = BASE_TEST_IDS.workspaceId
        const testOrgId = BASE_TEST_IDS.organizationId

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe('Create Variable', () => {
            it('should create a variable', async () => {
                const newVariable = new Variable()
                newVariable.name = 'TEST_VARIABLE'
                newVariable.value = 'test-value'
                newVariable.type = 'string'
                newVariable.workspaceId = testWorkspaceId

                const result = await variablesService.createVariable(newVariable, testOrgId)

                expect(result).toBeDefined()
                expect(result.id).toBeDefined()
                expect(result.name).toBe('TEST_VARIABLE')
                expect(result.value).toBe('test-value')
                expect(result.type).toBe('string')

                testVariableId = result.id
            })

            it('should create variable with static type', async () => {
                const newVariable = new Variable()
                newVariable.name = 'STATIC_VARIABLE'
                newVariable.value = 'static-value'
                newVariable.type = 'static'
                newVariable.workspaceId = testWorkspaceId

                const result = await variablesService.createVariable(newVariable, testOrgId)

                expect(result).toBeDefined()
                expect(result.type).toBe('static')
            })

            it('should create variable with runtime type', async () => {
                const newVariable = new Variable()
                newVariable.name = 'RUNTIME_VARIABLE'
                newVariable.value = 'runtime-value'
                newVariable.type = 'runtime'
                newVariable.workspaceId = testWorkspaceId

                const result = await variablesService.createVariable(newVariable, testOrgId)

                expect(result).toBeDefined()
                expect(result.type).toBe('runtime')
            })

            it('should create variable with empty value', async () => {
                const newVariable = new Variable()
                newVariable.name = 'EMPTY_VARIABLE'
                newVariable.value = ''
                newVariable.type = 'string'
                newVariable.workspaceId = testWorkspaceId

                const result = await variablesService.createVariable(newVariable, testOrgId)

                expect(result).toBeDefined()
                expect(result.value).toBe('')
            })
        })

        describe('Get Variables', () => {
            it('should get all variables', async () => {
                const result = await variablesService.getAllVariables(testWorkspaceId)

                expect(result).toBeDefined()
                expect(Array.isArray(result)).toBe(true)
                expect(result.length).toBeGreaterThan(0)
            })

            it('should get variables with pagination', async () => {
                const result = await variablesService.getAllVariables(testWorkspaceId, 1, 10)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('data')
                expect(result).toHaveProperty('total')
                expect(Array.isArray(result.data)).toBe(true)
            })

            it('should get variable by id', async () => {
                if (!testVariableId) return

                const result = await variablesService.getVariableById(testVariableId)

                expect(result).toBeDefined()
                expect(result.id).toBe(testVariableId)
                expect(result.name).toBe('TEST_VARIABLE')
            })

            it('should return null for non-existent variable', async () => {
                const result = await variablesService.getVariableById('non-existent-id')
                expect(result).toBeNull()
            })
        })

        describe('Update Variable', () => {
            it('should update variable value', async () => {
                if (!testVariableId) return

                const variable = await variablesService.getVariableById(testVariableId)

                const updatedVariable = new Variable()
                updatedVariable.value = 'updated-value'

                const result = await variablesService.updateVariable(variable, updatedVariable)

                expect(result).toBeDefined()
                expect(result.value).toBe('updated-value')
                expect(result.name).toBe('TEST_VARIABLE')
            })

            it('should update variable type', async () => {
                if (!testVariableId) return

                const variable = await variablesService.getVariableById(testVariableId)

                const updatedVariable = new Variable()
                updatedVariable.type = 'static'

                const result = await variablesService.updateVariable(variable, updatedVariable)

                expect(result).toBeDefined()
                expect(result.type).toBe('static')
            })

            it('should update variable name', async () => {
                if (!testVariableId) return

                const variable = await variablesService.getVariableById(testVariableId)

                const updatedVariable = new Variable()
                updatedVariable.name = 'UPDATED_VARIABLE_NAME'

                const result = await variablesService.updateVariable(variable, updatedVariable)

                expect(result).toBeDefined()
                expect(result.name).toBe('UPDATED_VARIABLE_NAME')
            })
        })

        describe('Import Variables', () => {
            it('should import multiple variables', async () => {
                const variables = [
                    {
                        name: 'IMPORT_VAR_1',
                        value: 'value1',
                        type: 'string',
                        workspaceId: testWorkspaceId
                    },
                    {
                        name: 'IMPORT_VAR_2',
                        value: 'value2',
                        type: 'static',
                        workspaceId: testWorkspaceId
                    },
                    {
                        name: 'IMPORT_VAR_3',
                        value: 'value3',
                        type: 'runtime',
                        workspaceId: testWorkspaceId
                    }
                ]

                const result = await variablesService.importVariables(variables)

                expect(result).toBeDefined()
                // TypeORM InsertResult, not array
                expect(result).toHaveProperty('identifiers')

                // Verify all variables were created
                const allVars = await variablesService.getAllVariables(testWorkspaceId)
                const importedVars = (Array.isArray(allVars) ? allVars : allVars.data || []).filter((v: Variable) =>
                    v.name.startsWith('IMPORT_VAR_')
                )
                expect(importedVars.length).toBeGreaterThanOrEqual(3)
            })

            it('should import variable with special characters', async () => {
                const variables = [
                    {
                        name: 'SPECIAL_VAR_!@#',
                        value: 'special-value',
                        type: 'string',
                        workspaceId: testWorkspaceId
                    }
                ]

                const result = await variablesService.importVariables(variables)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('identifiers')
            })

            it('should handle import with empty array', async () => {
                const result = await variablesService.importVariables([])

                // Returns undefined for empty array
                expect(result).toBeUndefined()
            })
        })

        describe('Variable Types', () => {
            it('should handle string type variable', async () => {
                const newVariable = new Variable()
                newVariable.name = 'STRING_TYPE_VAR'
                newVariable.value = 'test string value'
                newVariable.type = 'string'
                newVariable.workspaceId = testWorkspaceId

                const result = await variablesService.createVariable(newVariable, testOrgId)

                expect(result.type).toBe('string')
                expect(typeof result.value).toBe('string')
            })

            it('should handle static type variable', async () => {
                const newVariable = new Variable()
                newVariable.name = 'STATIC_TYPE_VAR'
                newVariable.value = 'static value'
                newVariable.type = 'static'
                newVariable.workspaceId = testWorkspaceId

                const result = await variablesService.createVariable(newVariable, testOrgId)

                expect(result.type).toBe('static')
            })

            it('should handle runtime type variable', async () => {
                const newVariable = new Variable()
                newVariable.name = 'RUNTIME_TYPE_VAR'
                newVariable.value = 'runtime value'
                newVariable.type = 'runtime'
                newVariable.workspaceId = testWorkspaceId

                const result = await variablesService.createVariable(newVariable, testOrgId)

                expect(result.type).toBe('runtime')
            })
        })

        describe('Variable Workspace Isolation', () => {
            it('should only return variables for specific workspace', async () => {
                const result = await variablesService.getAllVariables(testWorkspaceId)

                const variables = Array.isArray(result) ? result : result.data || []
                variables.forEach((variable: Variable) => {
                    expect(variable.workspaceId).toBe(testWorkspaceId)
                })
            })
        })

        describe('Delete Variable', () => {
            it('should delete a variable', async () => {
                if (!testVariableId) return

                const result = await variablesService.deleteVariable(testVariableId)

                expect(result).toBeDefined()

                // Verify variable was deleted
                const deletedVariable = await variablesService.getVariableById(testVariableId)
                expect(deletedVariable).toBeNull()
            })

            it('should handle deleting non-existent variable', async () => {
                const result = await variablesService.deleteVariable('non-existent-id')

                expect(result).toBeDefined()
            })

            afterAll(async () => {
                // Clean up all test variables
                const allVariables = await variablesService.getAllVariables(testWorkspaceId)
                const variables = Array.isArray(allVariables) ? allVariables : allVariables.data || []

                for (const variable of variables) {
                    if (
                        variable.name.startsWith('TEST_') ||
                        variable.name.startsWith('STATIC_') ||
                        variable.name.startsWith('RUNTIME_') ||
                        variable.name.startsWith('EMPTY_') ||
                        variable.name.startsWith('UPDATED_') ||
                        variable.name.startsWith('IMPORT_') ||
                        variable.name.startsWith('SPECIAL_') ||
                        variable.name.startsWith('STRING_')
                    ) {
                        try {
                            await variablesService.deleteVariable(variable.id)
                        } catch (error) {
                            // Ignore cleanup errors
                        }
                    }
                }
            })
        })
    })
}
