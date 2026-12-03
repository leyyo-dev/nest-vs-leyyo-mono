import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where an invoice is sent: the address with the tax number of the customer. */
@Fqn(FQN.of('billing.Address'))
export class Address {
  @Field('leyyo.core.PlainText')
  street!: string;
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('leyyo.core.PlainText')
  taxId!: string;
}
