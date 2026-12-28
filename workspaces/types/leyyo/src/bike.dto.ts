import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** A bike as the shop shows it. */
@Fqn(FQN.of('Bike'))
export class BikeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer<{ min: 1, max: 30 }>')
  gears!: number;
  @Field('leyyo.core.Integer<{ min: 0 }>')
  priceCents!: number;
}
