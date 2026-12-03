import { Field } from '@leyyo/core';

/** The event of bikes held back for an order. */
export class StockReservedDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
