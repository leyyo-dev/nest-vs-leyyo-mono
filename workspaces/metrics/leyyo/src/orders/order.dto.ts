import { Field } from '@leyyo/core';

/** A placed order: the body of `POST /orders`, the event and the data of the receipt job. */
export class OrderPlacedDto {
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.Integer')
  bikeId!: number;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
