import { Column, Entity, PrimaryColumn } from 'typeorm';

/** A bike of the shop. */
@Entity({ name: 'bikes' })
export class Bike {
  @PrimaryColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;
}
