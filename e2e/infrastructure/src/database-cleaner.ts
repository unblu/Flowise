import { DataSource } from 'typeorm'
import { logger } from './logger'

// Tables to preserve (system defaults)
const PRESERVED_TABLES = ['role', 'migrations']

/**
 * Cleans all test data from the database.
 * Dynamically gets all tables and truncates them (except preserved ones).
 */
export async function cleanDatabase(dataSource: DataSource): Promise<void> {
    if (!dataSource.isInitialized) {
        logger.warn('DataSource not initialized, skipping database cleanup')
        return
    }

    const queryRunner = dataSource.createQueryRunner()

    try {
        await queryRunner.connect()

        // Get all table names from the database
        const tables = await queryRunner.query(`
            SELECT tablename FROM pg_tables
            WHERE schemaname = 'public'
        `)

        const tableNames: string[] = tables
            .map((t: { tablename: string }) => t.tablename)
            .filter((name: string) => !PRESERVED_TABLES.includes(name))

        if (tableNames.length === 0) {
            return
        }

        // Truncate all tables in one statement (PostgreSQL handles FK order with CASCADE)
        const truncateQuery = `TRUNCATE TABLE ${tableNames.map((name) => `"${name}"`).join(', ')} CASCADE`
        await queryRunner.query(truncateQuery)

        logger.info(`Database cleaned (${tableNames.length} tables truncated)`)
    } finally {
        await queryRunner.release()
    }
}
