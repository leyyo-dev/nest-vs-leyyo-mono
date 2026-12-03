import { Column, Entity, PrimaryGeneratedColumn, VersionColumn } from 'typeorm';

/** A bike with TypeORM's version column, which `save` and `update` move on. */
@Entity({ name: 'bikes' })
export class VersionedBike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  model: string;

  @Column({ type: 'int' })
  stock: number;

  @Column({ type: 'int' })
  price: number;

  @VersionColumn()
  version: number;
}
