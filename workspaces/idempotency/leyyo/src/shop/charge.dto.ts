import { Field, Fqn, Integer } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** What a customer pays for: an order and its amount in cents. */
@Fqn(FQN.of('ChargeInput'))
export class ChargeInput {
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.Integer')
  @Integer({ min: 1 })
  amountCents!: number;
}

/** A booked charge or refund. */
@Fqn(FQN.of('Charge'))
export class ChargeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  orderId!: string;
  @Field('leyyo.core.Integer')
  amountCents!: number;
}

/** How the payment provider answers the next charge. */
@Fqn(FQN.of('ProviderMode'))
export class ProviderModeInput {
  @Field('leyyo.core.PlainText')
  mode!: string;
}

/** What the shop booked so far. */
@Fqn(FQN.of('Ledger'))
export class LedgerDto {
  @Field('leyyo.core.Integer')
  charges!: number;
  @Field('leyyo.core.Integer')
  refunds!: number;
}
