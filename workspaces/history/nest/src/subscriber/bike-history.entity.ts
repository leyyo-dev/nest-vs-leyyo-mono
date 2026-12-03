import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** What happened to a bike. */
export type BikeAction = 'created' | 'updated' | 'removed';

/** A changed field: what it was and what it became. */
export interface FieldChange {
  readonly before?: unknown;
  readonly after?: unknown;
}

/** One change of a bike: who made it, when, which fields changed, and the row after it. */
@Entity({ name: 'nest_bike_history' })
@Index(['bikeId', 'id'])
export class BikeHistory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  bikeId: number;

  @Column({ type: 'text' })
  action: BikeAction;

  @Column({ type: 'text', nullable: true })
  userId: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  at: Date;

  @Column({ type: 'jsonb' })
  changes: Record<string, FieldChange>;

  @Column({ type: 'jsonb' })
  snapshot: Record<string, unknown>;
}
