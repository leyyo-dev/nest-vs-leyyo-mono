import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A bike of the shop, as release 2 knows it: the price in cents and its currency. */
@Entity({ name: 'bikes' })
export class Bike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'integer' })
  priceCents: number;

  @Column({ type: 'text' })
  currency: string;
}
