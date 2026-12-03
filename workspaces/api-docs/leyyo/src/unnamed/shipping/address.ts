import { Field } from '@leyyo/core';

/** Where a parcel is brought: the address with the floor of the flat. */
export class Address {
  @Field('leyyo.core.PlainText')
  street!: string;
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('leyyo.core.Integer')
  floor!: number;
}
