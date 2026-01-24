import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddDocumentStoreSchedule1759500000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `CREATE TABLE IF NOT EXISTS "document_store_schedule" (
                "id" varchar PRIMARY KEY NOT NULL,
                "storeId" varchar NOT NULL,
                "enabled" integer NOT NULL DEFAULT 0,
                "scheduleType" varchar NOT NULL,
                "cronExpression" varchar,
                "intervalMinutes" integer,
                "lastRunAt" datetime,
                "nextRunAt" datetime,
                "lastRunStatus" varchar,
                "lastRunError" text,
                "consecutiveFailures" integer NOT NULL DEFAULT 0,
                "maxFailures" integer,
                "workspaceId" varchar,
                "createdDate" datetime NOT NULL DEFAULT (datetime('now')),
                "updatedDate" datetime NOT NULL DEFAULT (datetime('now'))
            );`
        )
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_docstore_schedule_storeId" ON "document_store_schedule" ("storeId");`
        )
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_docstore_schedule_workspaceId" ON "document_store_schedule" ("workspaceId");`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_docstore_schedule_workspaceId";`)
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_docstore_schedule_storeId";`)
        await queryRunner.query(`DROP TABLE IF EXISTS "document_store_schedule";`)
    }
}
