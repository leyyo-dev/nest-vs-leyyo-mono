import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A rental as the shop shows it. */
@Fqn(FQN.of('Rental'))
export class RentalDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('leyyo.core.Integer')
  days!: number;
}

/** `POST /rentals`. */
@Fqn(FQN.of('NewRental'))
export class NewRentalDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('leyyo.core.Integer')
  days!: number;
}
