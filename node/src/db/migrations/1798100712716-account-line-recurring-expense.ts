import { MigrationInterface, QueryRunner } from "typeorm";

export class AccountLineRecurringExpense1798100712716 implements MigrationInterface {
    name = 'AccountLineRecurringExpense1798100712716'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "account_line" ADD "recurring_expense_id" integer`);
        await queryRunner.query(`ALTER TABLE "account_line" ADD CONSTRAINT "CHK_044adca7a1d267c3ece2f12400" CHECK (("recurring_expense_id" IS NULL OR "source" = 'system'))`);
        await queryRunner.query(`ALTER TABLE "account_line" ADD CONSTRAINT "FK_a97bd8e0443d2413aaf56a8ae9c" FOREIGN KEY ("recurring_expense_id") REFERENCES "recurring_expense"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "account_line" DROP CONSTRAINT "FK_a97bd8e0443d2413aaf56a8ae9c"`);
        await queryRunner.query(`ALTER TABLE "account_line" DROP CONSTRAINT "CHK_044adca7a1d267c3ece2f12400"`);
        await queryRunner.query(`ALTER TABLE "account_line" DROP COLUMN "recurring_expense_id"`);
    }

}
