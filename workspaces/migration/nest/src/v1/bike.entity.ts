import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A bike of the shop, as release 1 knew it: a price and a colour. */
@Entity({ name: 'bikes' })
export class Bike {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'text', nullable: true })
  color: string | null;
}
