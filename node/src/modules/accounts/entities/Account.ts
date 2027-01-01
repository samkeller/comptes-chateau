import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { decimalNumberTransformer } from "../../../utils/DecimalNumberTransformer";
import type { AccountUser } from "./AccountUser";
import { User } from "../../core/entities/User";

@Entity("account")
export class Account {

    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: "varchar", length: 255 })
    label: string;

    @Column({ type: "varchar", length: 100, nullable: true })
    bank: string | null;

    /* ========================
       BASELINE
    ======================== */
    @Column({ type: "decimal", precision: 15, scale: 2, default: 0, transformer: decimalNumberTransformer })
    baseLineAmount: number;

    @Column({ type: "date" })
    baseLineEffectiveDate: Date;

    /* ========================
       AUDIT
    ======================== */
    @Column({ type: "int", name: "created_by" })
    createdById: number;

    @ManyToOne(() => User)
    @JoinColumn({ name: "created_by" })
    createdBy: User;

    @CreateDateColumn({ name: "created_at" })
    createdAt: Date;

    /* ========================
       RELATIONS
    ======================== */
    @OneToMany("AccountUser", "account")
    accountUsers: AccountUser[];
}