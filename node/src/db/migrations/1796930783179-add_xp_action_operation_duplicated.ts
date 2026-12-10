import { MigrationInterface, QueryRunner } from "typeorm";

export class AddXpActionOperationDuplicated1796930783179 implements MigrationInterface {
    name = 'AddXpActionOperationDuplicated1796930783179'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "user_xp_log_action_enum" RENAME TO "user_xp_log_action_enum_old"`);
        await queryRunner.query(`CREATE TYPE "user_xp_log_action_enum" AS ENUM('ACCOUNT_LINE_RULE_CREATED', 'ACCOUNT_LINE_OPERATION_CREATED', 'ACCOUNT_LINE_OPERATION_DUPLICATED', 'ACCOUNT_LINE_OPERATION_VALIDATED', 'ACCOUNT_RECURRING_EXPENSE_CREATED', 'KANBAN_TASK_COMPLETED', 'KANBAN_TASK_CREATED', 'STOCK_ITEM_CREATED', 'STOCK_UNIT_CREATED', 'STOCK_UNIT_TAKE', 'BANQUE_POSTALE_OPERATION_IMPORTED', 'BANQUE_POSTALE_OPERATION_LINKED')`);
        await queryRunner.query(`ALTER TABLE "user_xp_log" ALTER COLUMN "action" TYPE "user_xp_log_action_enum" USING "action"::"text"::"user_xp_log_action_enum"`);
        await queryRunner.query(`DROP TYPE "user_xp_log_action_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "user_xp_log" WHERE "action" = 'ACCOUNT_LINE_OPERATION_DUPLICATED'`);
        await queryRunner.query(`CREATE TYPE "user_xp_log_action_enum_old" AS ENUM('ACCOUNT_LINE_RULE_CREATED', 'ACCOUNT_LINE_OPERATION_CREATED', 'ACCOUNT_LINE_OPERATION_VALIDATED', 'ACCOUNT_RECURRING_EXPENSE_CREATED', 'KANBAN_TASK_COMPLETED', 'KANBAN_TASK_CREATED', 'STOCK_ITEM_CREATED', 'STOCK_UNIT_CREATED', 'STOCK_UNIT_TAKE', 'BANQUE_POSTALE_OPERATION_IMPORTED', 'BANQUE_POSTALE_OPERATION_LINKED')`);
        await queryRunner.query(`ALTER TABLE "user_xp_log" ALTER COLUMN "action" TYPE "user_xp_log_action_enum_old" USING "action"::"text"::"user_xp_log_action_enum_old"`);
        await queryRunner.query(`DROP TYPE "user_xp_log_action_enum"`);
        await queryRunner.query(`ALTER TYPE "user_xp_log_action_enum_old" RENAME TO "user_xp_log_action_enum"`);
    }

}
