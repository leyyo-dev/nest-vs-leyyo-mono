import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the shop tells a customer about an article, as the handler writes it. */
export interface Availability {
  sku: string;
  available: number;
}

/** What the shop tells a customer about an article. */
@Fqn(FQN.of('Availability'))
export class AvailabilityDto implements Availability {
  @Field('leyyo.core.PlainText')
  sku!: string;
  @Field('leyyo.core.Integer')
  available!: number;
}
