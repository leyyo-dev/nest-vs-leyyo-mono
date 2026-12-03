import { Field } from '@leyyo/core';

/** Where an invoice is sent: the address with the tax number of the customer. */
export class Address {
  @Field('leyyo.core.PlainText')
  street!: string;
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('leyyo.core.PlainText')
  taxId!: string;
}
