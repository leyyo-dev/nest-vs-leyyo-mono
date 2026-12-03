import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A bike of the shop. */
@Entity({ name: 'bikes' })
export class Bike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  model: string;

  @Column({ type: 'int' })
  stock: number;

  @Column({ type: 'int' })
  price: number;
}
