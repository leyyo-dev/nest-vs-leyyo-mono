import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The order asked for, by the bike it is for. */
@Fqn(FQN.of('OrderQuery'))
export class OrderQueryDto {
  @Field('leyyo.core.PlainText')
  sku!: string;
}
