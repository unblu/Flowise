import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddDocumentStoreSchedule1759500000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `CREATE TABLE IF NOT EXISTS \`document_store_schedule\` (
                \`id\` varchar(36) NOT NULL,
                \`storeId\` varchar(36) NOT NULL,
                \`enabled\` tinyint(1) NOT NULL DEFAULT 0,
                \`scheduleType\` varchar(20) NOT NULL,
                \`cronExpression\` varchar(100),
                \`intervalMinutes\` int,
                \`lastRunAt\` datetime(6),
                \`nextRunAt\` datetime(6),
                \`lastRunStatus\` varchar(20),
                \`lastRunError\` text,
                \`consecutiveFailures\` int NOT NULL DEFAULT 0,
                \`maxFailures\` int,
                \`workspaceId\` varchar(255),
                \`createdDate\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updatedDate\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                PRIMARY KEY (\`id\`),
                KEY \`IDX_docstore_schedule_storeId\` (\`storeId\`),
                KEY \`IDX_docstore_schedule_workspaceId\` (\`workspaceId\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS \`document_store_schedule\`;`)
    }
}
