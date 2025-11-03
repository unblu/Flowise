import { DataSource } from 'typeorm'

/**
 * Interface for test fixtures that need to be cleaned up
 */
export interface TestFixture {
    /**
     * Setup function called before tests
     */
    setup: (dataSource: DataSource) => Promise<any>

    /**
     * Cleanup function called after tests
     */
    cleanup: (dataSource: DataSource, setupResult: any) => Promise<void>
}

/**
 * Manages lifecycle of test fixtures for a specific test suite
 */
export class FixtureManager {
    private fixtures: Map<string, { fixture: TestFixture; setupResult: any }> = new Map()
    private dataSource: DataSource | null = null

    constructor(private name: string) {}

    /**
     * Initialize the fixture manager with a data source
     */
    initialize(dataSource: DataSource) {
        this.dataSource = dataSource
    }

    /**
     * Register a fixture with setup and cleanup functions
     */
    register<T>(name: string, fixture: TestFixture): void {
        this.fixtures.set(name, {
            fixture,
            setupResult: null
        })
    }

    /**
     * Setup all registered fixtures (call in beforeAll)
     */
    async setupAll(): Promise<void> {
        if (!this.dataSource) {
            throw new Error('FixtureManager not initialized. Call initialize() first.')
        }

        console.log(`🔧 [${this.name}]: Setting up fixtures...`)

        for (const [name, fixtureData] of this.fixtures.entries()) {
            console.log(`  📦 Setting up fixture: ${name}`)
            fixtureData.setupResult = await fixtureData.fixture.setup(this.dataSource)
        }

        console.log(`✅ [${this.name}]: All fixtures set up successfully`)
    }

    /**
     * Cleanup all registered fixtures (call in afterAll)
     */
    async cleanupAll(): Promise<void> {
        if (!this.dataSource) {
            console.warn(`⚠️  [${this.name}]: DataSource not available for cleanup`)
            return
        }

        console.log(`🧹 [${this.name}]: Cleaning up fixtures...`)

        // Cleanup in reverse order
        const fixturesArray = Array.from(this.fixtures.entries()).reverse()

        for (const [name, fixtureData] of fixturesArray) {
            try {
                console.log(`  🗑️  Cleaning up fixture: ${name}`)
                await fixtureData.fixture.cleanup(this.dataSource, fixtureData.setupResult)
            } catch (error) {
                console.error(`  ❌ Error cleaning up fixture ${name}:`, error)
            }
        }

        console.log(`✅ [${this.name}]: All fixtures cleaned up`)
    }

    /**
     * Get data from a specific fixture
     */
    get<T>(name: string): T {
        const fixtureData = this.fixtures.get(name)
        if (!fixtureData) {
            throw new Error(`Fixture ${name} not found`)
        }
        return fixtureData.setupResult as T
    }
}

/**
 * Create a fixture manager for a test suite
 */
export function createFixtureManager(name: string): FixtureManager {
    return new FixtureManager(name)
}

/**
 * Helper to use fixtures in a test suite
 */
export function useFixtures(
    dataSource: DataSource,
    setupFn: (manager: FixtureManager) => void | Promise<void>
): { beforeAll: () => Promise<void>; afterAll: () => Promise<void>; manager: FixtureManager } {
    const manager = new FixtureManager('Test Suite')
    manager.initialize(dataSource)

    return {
        manager,
        beforeAll: async () => {
            await setupFn(manager)
            await manager.setupAll()
        },
        afterAll: async () => {
            await manager.cleanupAll()
        }
    }
}
