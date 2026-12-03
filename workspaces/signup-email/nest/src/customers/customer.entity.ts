import { Column, Entity, PrimaryColumn } from 'typeorm';

/** A customer of the shop: a row of `signup_email_customers`. */
@Entity({ name: 'signup_email_customers' })
export class Customer {
  @PrimaryColumn('uuid')
  id: string;

  @Column('text')
  email: string;

  @Column('text')
  name: string;

  @Column('text')
  language: string;
}
