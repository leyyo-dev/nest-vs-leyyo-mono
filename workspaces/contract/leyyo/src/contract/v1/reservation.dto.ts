import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** Bikes held back. */
@Fqn(FQN.of('Reservation'))
export class ReservationDto {
  @Field('leyyo.core.PlainText')
  reservationId!: string;
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
