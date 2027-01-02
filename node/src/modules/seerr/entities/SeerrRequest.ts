import type { SeerrMediaType, SeerrStatus } from "@chocosous/shared";
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";

@Entity("seerr_request")
@Unique(["tmdbId", "mediaType"])
export class SeerrRequest {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: "int", nullable: true })
    seerrRequestId: number | null;

    @Index()
    @Column({ type: "int" })
    tmdbId: number;

    @Column({ type: "varchar", length: 16 })
    mediaType: SeerrMediaType;

    @Column({ type: "varchar", length: 500 })
    title: string;

    @Column({ type: "varchar", length: 1000, nullable: true })
    posterUrl: string | null;

    @Column({ type: "varchar", length: 32 })
    status: SeerrStatus;

    @Column({ type: "bigint", nullable: true })
    downloadedBytes: number | null;

    @Column({ type: "bigint", nullable: true })
    totalBytes: number | null;

    @Column({ type: "varchar", length: 32, nullable: true })
    estimatedTimeLeft: string | null;

    @Column({ type: "varchar", length: 1000, nullable: true })
    issue: string | null;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
