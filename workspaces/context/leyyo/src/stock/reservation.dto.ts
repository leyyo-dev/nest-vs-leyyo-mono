import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Bikes held back, as a caller reads them. */
export interface Reservation {
  sku: string;
  quantity: number;
}

/** Bikes held back. */
@Fqn(FQN.of('Reservation'))
export class ReservationDto implements Reservation {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}
