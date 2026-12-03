import { Column, DeleteDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A bike of the shop; `deletedAt` makes it a soft-deleted entity of TypeORM. */
@Entity({ name: 'bikes' })
export class Bike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text', unique: true })
  sku: string;

  @Column({ type: 'text' })
  model: string;

  @Column({ type: 'integer' })
  price: number;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
