import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** The bike of release 2 with a default for each new column, so `synchronize` can add them to a table with rows. */
@Entity({ name: 'bikes' })
export class Bike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'integer', default: 0 })
  priceCents: number;

  @Column({ type: 'text', default: 'EUR' })
  currency: string;
}
