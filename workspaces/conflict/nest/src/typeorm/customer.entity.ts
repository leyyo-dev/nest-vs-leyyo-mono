import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** A customer of a shop; the email, the phone and the card number of a shop are unique. */
@Entity({ name: 'customers' })
@Unique('uq_customers_shop_card', ['shop', 'cardNo'])
export class Customer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ type: 'text', unique: true })
  phone: string;

  @Column({ type: 'text' })
  shop: string;

  @Column({ type: 'text', name: 'card_no' })
  cardNo: string;
}
