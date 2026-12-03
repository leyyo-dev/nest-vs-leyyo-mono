import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where a parcel is brought: the address with the floor of the flat. */
@Fqn(FQN.of('shipping.Address'))
export class Address {
  @Field('leyyo.core.PlainText')
  street!: string;
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('leyyo.core.Integer')
  floor!: number;
}
