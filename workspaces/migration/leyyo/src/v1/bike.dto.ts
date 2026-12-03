import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A bike of the shop, as release 1 answered it: a price and a colour. */
@Fqn(FQN.of('Bike'))
export class BikeDto {
  @Field('leyyo.core.Integer')
  id!: number;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.PlainText | null')
  color!: string | null;
}

/** A row of `bikes`, as the statement of the repository reads it. */
export interface Bike {
  readonly id: number;
  readonly name: string;
  readonly price: number;
  readonly color: string | null;
}
