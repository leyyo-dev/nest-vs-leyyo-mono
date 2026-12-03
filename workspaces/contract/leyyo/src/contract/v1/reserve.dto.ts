import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../../shop/namespace.ts';

/** Bikes to hold back for an order. */
@Fqn(FQN.of('Reserve'))
export class ReserveDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
  @Field('leyyo.core.PlainText | undefined')
  branch?: string;
}
