import { Field } from '@leyyo/core';

/** `POST /reservations/...`: the article to reserve. */
export class ReservationBodyDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
}
