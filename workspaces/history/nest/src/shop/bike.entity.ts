import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';

/** A bike of the shop, with the special columns TypeORM fills on its own. */
@Entity({ name: 'nest_bikes' })
export class Bike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  model: string;

  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'text', unique: true })
  frameNo: string;

  @Column({ type: 'text' })
  ownerEmail: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @VersionColumn()
  version: number;
}
