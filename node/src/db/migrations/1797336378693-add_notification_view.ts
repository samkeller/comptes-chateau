import { MigrationInterface, QueryRunner } from "typeorm";

export class AddNotificationView1797336378693 implements MigrationInterface {
    name = 'AddNotificationView1797336378693'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "notification_view" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "key" character varying(255) NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_4c08c56ed57ee0db07a8c3c6895" UNIQUE ("userId", "key"), CONSTRAINT "PK_085046516da7343fda0838c202b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "notification_view" ADD CONSTRAINT "FK_69739b44eea23344d12e63e9b79" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "notification_view" DROP CONSTRAINT "FK_69739b44eea23344d12e63e9b79"`);
        await queryRunner.query(`DROP TABLE "notification_view"`);
    }

}
