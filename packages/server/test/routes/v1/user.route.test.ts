import { StatusCodes } from 'http-status-codes'
import supertest from 'supertest'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'

export function userRouteTest() {
    describe('User Route', () => {
        const route = '/api/v1/user'

        describe(`GET ${route}/test requires authentication`, () => {
            const statusCode = StatusCodes.UNAUTHORIZED

            it(`should return a ${statusCode} status without authentication`, async () => {
                await supertest(getRunningExpressApp().app)
                    .get(`${route + '/test'}`)
                    .expect(statusCode)
                    .then((response) => {
                        const body = response.body
                        expect(body.error).toBeDefined()
                        expect(body.error).toContain('Unauthorized')
                    })
            })
        })

        describe(`POST ${route}/test requires authentication`, () => {
            const statusCode = StatusCodes.UNAUTHORIZED

            it(`should return a ${statusCode} status without authentication`, async () => {
                await supertest(getRunningExpressApp().app)
                    .post(`${route + '/test'}`)
                    .expect(statusCode)
                    .then((response) => {
                        const body = response.body
                        expect(body.error).toBeDefined()
                        expect(body.error).toContain('Unauthorized')
                    })
            })
        })

        describe(`PUT ${route}/test requires authentication`, () => {
            const statusCode = StatusCodes.UNAUTHORIZED

            it(`should return a ${statusCode} status without authentication`, async () => {
                await supertest(getRunningExpressApp().app)
                    .put(`${route + '/test'}`)
                    .expect(statusCode)
                    .then((response) => {
                        const body = response.body
                        expect(body.error).toBeDefined()
                        expect(body.error).toContain('Unauthorized')
                    })
            })
        })
    })
}
