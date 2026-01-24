import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddDocumentStoreSchedule1759500000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `CREATE TABLE IF NOT EXISTS document_store_schedule (
                id uuid NOT NULL DEFAULT uuid_generate_v4(),
                "storeId" uuid NOT NULL,
                "enabled" boolean NOT NULL DEFAULT false,
                "scheduleType" varchar NOT NULL,
                "cronExpression" varchar,
                "intervalMinutes" integer,
                "lastRunAt" timestamp,
                "nextRunAt" timestamp,
                "lastRunStatus" varchar,
                "lastRunError" text,
                "consecutiveFailures" integer NOT NULL DEFAULT 0,
                "maxFailures" integer,
                "workspaceId" varchar,
                "createdDate" timestamp NOT NULL DEFAULT now(),
                "updatedDate" timestamp NOT NULL DEFAULT now(),
                CONSTRAINT "PK_docstore_schedule_id" PRIMARY KEY (id)
            );`
        )
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_docstore_schedule_storeId" ON document_store_schedule USING btree ("storeId");`
        )
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_docstore_schedule_workspaceId" ON document_store_schedule USING btree ("workspaceId");`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_docstore_schedule_workspaceId";`)
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_docstore_schedule_storeId";`)
        await queryRunner.query(`DROP TABLE IF EXISTS document_store_schedule;`)
    }
}
