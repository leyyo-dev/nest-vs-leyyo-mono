import { Field, Fqn, Pii } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Bikes to hold back for an order, as a caller writes them. */
export interface Reserve {
  sku: string;
  quantity: number;
  email: string;
}

/** Bikes to hold back for an order; the address of the customer is personal data. */
@Fqn(FQN.of('Reserve'))
export class ReserveDto implements Reserve {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
  @Field('leyyo.core.Email')
  @Pii()
  email!: string;
}

/** What a reservation answers, as a handler returns it. */
export interface Reservation {
  reservationId: string;
}

/** What a reservation answers. */
@Fqn(FQN.of('Reservation'))
export class ReservationDto implements Reservation {
  @Field('leyyo.core.PlainText')
  reservationId!: string;
}
