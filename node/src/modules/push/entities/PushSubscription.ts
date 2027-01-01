import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { User } from "../../core/entities/User";

@Entity("push_subscription")
@Unique(["endpoint"])
export class PushSubscription {
    @PrimaryGeneratedColumn()
    id: number;

    @Index()
    @Column({ type: "int" })
    userId: number;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId" })
    user: User;

    @Column({ type: "text" })
    endpoint: string;

    @Column({ type: "varchar", length: 255 })
    p256dh: string;

    @Column({ type: "varchar", length: 255 })
    auth: string;

    @CreateDateColumn()
    createdAt: Date;
}
