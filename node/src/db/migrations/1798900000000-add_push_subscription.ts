import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddPushSubscription1798900000000 implements MigrationInterface {
    name = "AddPushSubscription1798900000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "push_subscription" (
                "id" SERIAL PRIMARY KEY,
                "userId" integer NOT NULL,
                "endpoint" text NOT NULL,
                "p256dh" varchar(255) NOT NULL,
                "auth" varchar(255) NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_push_subscription_endpoint" UNIQUE ("endpoint"),
                CONSTRAINT "FK_push_subscription_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE
            )
        `);
        await queryRunner.query(`CREATE INDEX "IDX_push_subscription_userId" ON "push_subscription" ("userId")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "push_subscription"`);
    }
}
