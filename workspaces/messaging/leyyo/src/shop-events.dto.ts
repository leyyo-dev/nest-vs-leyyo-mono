import { Field } from '@leyyo/core';

/** The event of a placed order. */
export class OrderPlacedDto {
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}

/** The event of a counted shelf. */
export class ShelfCountedDto {
  @Field('leyyo.core.PlainText')
  countId!: string;
  @Field('leyyo.core.PlainText')
  shelf!: string;
}

/** The event of a booked repair. */
export class RepairBookedDto {
  @Field('leyyo.core.PlainText')
  repairId!: string;
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}
