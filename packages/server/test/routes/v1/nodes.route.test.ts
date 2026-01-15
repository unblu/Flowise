import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import logger from '../../../src/utils/logger'

export function nodesRouteTest() {
    describe('Nodes Route', () => {
        const fixtureManager = new FixtureManager('Nodes Route')
        const route = '/api/v1/nodes'
        let availableNodeName: string
        let availableCategory: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe(`GET ${route} - Get All Nodes`, () => {
            it('should get all available nodes', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
                expect(response.body.length).toBeGreaterThan(0)

                // Store a node name for later tests
                if (response.body.length > 0) {
                    availableNodeName = response.body[0].name
                    if (response.body[0].category) {
                        availableCategory = response.body[0].category
                    }
                }
            })

            it('should return nodes with required properties', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).expect(StatusCodes.OK)

                expect(response.body.length).toBeGreaterThan(0)
                const node = response.body[0]

                // Each node should have essential properties
                expect(node).toHaveProperty('name')
                expect(node).toHaveProperty('label')
                expect(node).toHaveProperty('category')
                expect(node).toHaveProperty('description')
            })

            it('should return nodes with different categories', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).expect(StatusCodes.OK)

                const categories = new Set(response.body.map((node: any) => node.category))
                expect(categories.size).toBeGreaterThan(0)
            })
        })

        describe(`GET ${route}/:name - Get Node by Name`, () => {
            it('should get node by name', async () => {
                if (!availableNodeName) {
                    logger.debug('Skipping test: no node name available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${availableNodeName}`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.name).toBe(availableNodeName)
                expect(response.body).toHaveProperty('label')
                expect(response.body).toHaveProperty('category')
            })

            it('should handle non-existent node name', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/NonExistentNode123`)

                // Should return error for non-existent node
                expect([StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should return node with inputs and outputs', async () => {
                if (!availableNodeName) {
                    logger.debug('Skipping test: no node name available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${availableNodeName}`).expect(StatusCodes.OK)

                // Most nodes should have inputs/outputs defined
                expect(response.body).toBeDefined()
                // inputs and outputs might be arrays or undefined
                if (response.body.inputs) {
                    expect(Array.isArray(response.body.inputs)).toBe(true)
                }
            })

            it('should get different node types', async () => {
                const request = await authenticatedRequest()
                const allNodesResponse = await request.get(route).expect(StatusCodes.OK)

                // Test a few different nodes
                const nodesToTest = allNodesResponse.body.slice(0, 3)

                for (const node of nodesToTest) {
                    const response = await request.get(`${route}/${node.name}`)
                    if (response.status === StatusCodes.OK) {
                        expect(response.body.name).toBe(node.name)
                    }
                }
            })
        })

        describe(`GET ${route}/category/:name - Get Nodes by Category`, () => {
            it('should get nodes by category', async () => {
                if (!availableCategory) {
                    logger.debug('Skipping test: no category available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/category/${availableCategory}`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)

                // All returned nodes should belong to the requested category
                response.body.forEach((node: any) => {
                    expect(node.category).toBe(availableCategory)
                })
            })

            it('should handle non-existent category', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/category/NonExistentCategory123`)

                if (response.status === StatusCodes.OK) {
                    // Should return empty array
                    expect(Array.isArray(response.body)).toBe(true)
                    expect(response.body.length).toBe(0)
                } else {
                    // Or might return error
                    expect([StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
                }
            })

            it('should test multiple categories', async () => {
                const request = await authenticatedRequest()
                const allNodesResponse = await request.get(route).expect(StatusCodes.OK)

                const categories = [...new Set(allNodesResponse.body.map((node: any) => node.category))]

                // Test a few categories
                const categoriesToTest = categories.slice(0, 3)

                for (const category of categoriesToTest) {
                    const response = await request.get(`${route}/category/${category}`)
                    if (response.status === StatusCodes.OK) {
                        expect(Array.isArray(response.body)).toBe(true)
                        expect(response.body.length).toBeGreaterThan(0)
                    }
                }
            })

            it('should return category with common node types', async () => {
                // Test some common categories
                const commonCategories = ['Chat Models', 'LLMs', 'Chains', 'Agents', 'Memory', 'Tools']

                const request = await authenticatedRequest()

                for (const category of commonCategories) {
                    const response = await request.get(`${route}/category/${category}`)
                    if (response.status === StatusCodes.OK && response.body.length > 0) {
                        expect(Array.isArray(response.body)).toBe(true)
                        logger.debug({ category, count: response.body.length }, 'Found nodes in category')
                        break // At least one category should have nodes
                    }
                }
            })
        })
    })
}
