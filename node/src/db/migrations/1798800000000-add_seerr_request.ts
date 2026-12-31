import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSeerrRequest1798800000000 implements MigrationInterface {
    name = "AddSeerrRequest1798800000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "seerr_request" (
                "id" SERIAL NOT NULL,
                "seerrRequestId" integer,
                "tmdbId" integer NOT NULL,
                "mediaType" character varying(16) NOT NULL,
                "title" character varying(500) NOT NULL,
                "posterUrl" character varying(1000),
                "status" character varying(32) NOT NULL,
                "downloadedBytes" bigint,
                "totalBytes" bigint,
                "estimatedTimeLeft" character varying(32),
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_seerr_request" PRIMARY KEY ("id"),
                CONSTRAINT "UQ_seerr_request_tmdb" UNIQUE ("tmdbId", "mediaType")
            )
        `);
        await queryRunner.query(`CREATE INDEX "IDX_seerr_request_tmdbId" ON "seerr_request" ("tmdbId")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_seerr_request_tmdbId"`);
        await queryRunner.query(`DROP TABLE "seerr_request"`);
    }
}
