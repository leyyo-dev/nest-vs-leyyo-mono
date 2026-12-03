import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Bike } from '../bikes/bike.entity.ts';

/** A rental of a bike to a customer. */
@Entity({ name: 'rentals' })
export class Rental {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  customer: string;

  @ManyToOne(() => Bike, { nullable: false })
  @JoinColumn({ name: 'bike_id' })
  bike: Bike;
}
