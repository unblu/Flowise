import request from 'supertest'
import { config } from '../../config'

describe('Ping API', () => {
    it('should return pong', async () => {
        const response = await request(config.baseUrl).get('/api/v1/ping')

        expect(response.status).toBe(200)
        expect(response.text).toBe('pong')
    })
})