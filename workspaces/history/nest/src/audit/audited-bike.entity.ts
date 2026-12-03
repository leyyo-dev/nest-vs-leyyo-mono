import { Auditable, AuditMask } from '@nest-toolbox/typeorm-audit-log';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';

/** A bike of the shop whose changes `@nest-toolbox/typeorm-audit-log` keeps. */
@Entity({ name: 'audited_bikes' })
@Auditable()
export class AuditedBike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  model: string;

  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'text', unique: true })
  frameNo: string;

  @Column({ type: 'text' })
  @AuditMask()
  ownerEmail: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @VersionColumn()
  version: number;
}
