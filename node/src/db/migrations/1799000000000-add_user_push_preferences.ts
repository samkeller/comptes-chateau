import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddUserPushPreferences1799000000000 implements MigrationInterface {
    name = "AddUserPushPreferences1799000000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "user"
            ADD COLUMN "pushPreferences" text NOT NULL DEFAULT '{"seerr_available":true,"seerr_failed":true}'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "pushPreferences"`);
    }
}
