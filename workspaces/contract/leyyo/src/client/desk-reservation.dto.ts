import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** How a reservation at the desk ended: `reserved`, `unknown-bike` or `sold-out`. */
@Fqn(FQN.of('DeskReservation'))
export class DeskReservationDto {
  @Field('leyyo.core.PlainText')
  result!: string;
  @Field('leyyo.core.PlainText | undefined')
  reservationId?: string;
  @Field('leyyo.core.Integer | undefined')
  available?: number;
}
