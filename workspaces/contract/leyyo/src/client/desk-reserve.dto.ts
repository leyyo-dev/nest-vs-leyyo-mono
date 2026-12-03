import { Field } from '@leyyo/core';

/** `POST /desk/reservations`. */
export class DeskReserveDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
