import { Field } from '@leyyo/core';

/** The job of packing an order, as its sender writes it. */
export interface PackOrder {
  sku: string;
}

/** The job of packing an order. */
export class PackOrderDto implements PackOrder {
  @Field('leyyo.core.PlainText')
  sku!: string;
}
