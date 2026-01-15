import { DataSource } from 'typeorm'
import { entities } from '../../src/database/entities'
import path from 'path'
import logger from '../../src/utils/logger'

let testDataSource: DataSource | null = null

export async function setupTestDatabase(): Promise<DataSource> {
    if (testDataSource && testDataSource.isInitialized) {
        return testDataSource
    }

    // Create SQLite in-memory database for tests
    testDataSource = new DataSource({
        type: 'sqlite',
        database: ':memory:', // In-memory database
        synchronize: true, // Auto-create schema
        dropSchema: false,
        logging: false, // Set to true for debugging
        entities: Object.values(entities),
        migrations: [],
        subscribers: []
    })

    await testDataSource.initialize()
    logger.debug('✅ Test database initialized (SQLite in-memory)')

    return testDataSource
}

export async function teardownTestDatabase(): Promise<void> {
    if (testDataSource && testDataSource.isInitialized) {
        await testDataSource.destroy()
        testDataSource = null
        logger.debug('✅ Test database destroyed')
    }
}

export function getTestDataSource(): DataSource {
    if (!testDataSource || !testDataSource.isInitialized) {
        throw new Error('Test database not initialized. Call setupTestDatabase() first.')
    }
    return testDataSource
}
