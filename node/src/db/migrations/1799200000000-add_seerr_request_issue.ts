import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddSeerrRequestIssue1799200000000 implements MigrationInterface {
    name = "AddSeerrRequestIssue1799200000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "seerr_request" ADD COLUMN "issue" character varying(1000)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "seerr_request" DROP COLUMN "issue"`);
    }
}
