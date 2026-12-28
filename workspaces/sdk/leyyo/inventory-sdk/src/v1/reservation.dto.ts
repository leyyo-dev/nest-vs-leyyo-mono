import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../leyyo/namespace.ts';

/** Articles held back, as a caller reads them. */
export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
}

/** Articles held back. */
@Fqn(FQN.of('Reservation'))
export class ReservationDto implements Reservation {
  @Field('leyyo.core.PlainText')
  reservationId!: string;
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
