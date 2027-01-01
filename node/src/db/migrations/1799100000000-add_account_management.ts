import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAccountManagement1799100000000 implements MigrationInterface {
    name = "AddAccountManagement1799100000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        const schema = queryRunner.connection.options.schema ?? "public";

        // 1. Ajouter les nouvelles colonnes sur account
        await queryRunner.query(`
            ALTER TABLE "${schema}"."account"
                ADD COLUMN "bank" varchar(100),
                ADD COLUMN "created_by" int,
                ADD COLUMN "created_at" TIMESTAMP NOT NULL DEFAULT now()
        `);

        // 2. Remplir created_by avec le premier utilisateur existant
        await queryRunner.query(`
            UPDATE "${schema}"."account"
            SET "created_by" = (SELECT "id" FROM "${schema}"."user" ORDER BY "id" LIMIT 1)
        `);

        // 3. Rendre created_by NOT NULL + FK
        await queryRunner.query(`
            ALTER TABLE "${schema}"."account"
                ALTER COLUMN "created_by" SET NOT NULL,
                ADD CONSTRAINT "FK_account_created_by_user"
                    FOREIGN KEY ("created_by") REFERENCES "${schema}"."user"("id")
        `);

        // 4. Transformer account.id en SERIAL (créer séquence + lier)
        await queryRunner.query(`
            CREATE SEQUENCE IF NOT EXISTS "${schema}"."account_id_seq"
                OWNED BY "${schema}"."account"."id"
        `);
        await queryRunner.query(`
            SELECT setval('"${schema}"."account_id_seq"',
                COALESCE((SELECT MAX("id") FROM "${schema}"."account"), 0))
        `);
        await queryRunner.query(`
            ALTER TABLE "${schema}"."account"
                ALTER COLUMN "id" SET DEFAULT nextval('"${schema}"."account_id_seq"')
        `);

        // 5. Créer la table account_user
        await queryRunner.query(`
            CREATE TYPE "${schema}"."account_user_role_enum" AS ENUM ('owner', 'member')
        `);
        await queryRunner.query(`
            CREATE TABLE "${schema}"."account_user" (
                "account_id" int NOT NULL,
                "user_id" int NOT NULL,
                "role" "${schema}"."account_user_role_enum" NOT NULL DEFAULT 'member',
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_account_user" PRIMARY KEY ("account_id", "user_id"),
                CONSTRAINT "FK_account_user_account"
                    FOREIGN KEY ("account_id") REFERENCES "${schema}"."account"("id") ON DELETE CASCADE,
                CONSTRAINT "FK_account_user_user"
                    FOREIGN KEY ("user_id") REFERENCES "${schema}"."user"("id") ON DELETE CASCADE
            )
        `);

        // 6. Seed : tous les utilisateurs existants → tous les comptes existants (role = owner)
        await queryRunner.query(`
            INSERT INTO "${schema}"."account_user" ("account_id", "user_id", "role")
            SELECT a."id", u."id", 'owner'
            FROM "${schema}"."account" a
            CROSS JOIN "${schema}"."user" u
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const schema = queryRunner.connection.options.schema ?? "public";

        await queryRunner.query(`DROP TABLE "${schema}"."account_user"`);
        await queryRunner.query(`DROP TYPE "${schema}"."account_user_role_enum"`);

        await queryRunner.query(`
            ALTER TABLE "${schema}"."account"
                ALTER COLUMN "id" DROP DEFAULT
        `);
        await queryRunner.query(`DROP SEQUENCE IF EXISTS "${schema}"."account_id_seq"`);

        await queryRunner.query(`
            ALTER TABLE "${schema}"."account"
                DROP CONSTRAINT "FK_account_created_by_user",
                DROP COLUMN "created_at",
                DROP COLUMN "created_by",
                DROP COLUMN "bank"
        `);
    }
}
