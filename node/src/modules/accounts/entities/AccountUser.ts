import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import { Account } from "./Account";
import { User } from "../../core/entities/User";

export enum AccountUserRole {
    OWNER = "owner",
    MEMBER = "member",
}

@Entity("account_user")
export class AccountUser {
    @PrimaryColumn({ type: "int", name: "account_id" })
    accountId: number;

    @PrimaryColumn({ type: "int", name: "user_id" })
    userId: number;

    @Column({
        type: "enum",
        enum: AccountUserRole,
        default: AccountUserRole.MEMBER,
    })
    role: AccountUserRole;

    @CreateDateColumn({ name: "created_at" })
    createdAt: Date;

    @ManyToOne(() => Account, (account) => account.accountUsers, { onDelete: "CASCADE" })
    @JoinColumn({ name: "account_id" })
    account: Account;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "user_id" })
    user: User;
}
