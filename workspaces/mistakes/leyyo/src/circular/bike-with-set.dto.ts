import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A set of bikes sold together. */
@Fqn(FQN.of('BikeSet'))
export class BikeSetDto {
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('velo.shop.BikeWithSet[]')
  bikes!: BikeWithSetDto[];
}

/** A bike with the set it is sold in. */
@Fqn(FQN.of('BikeWithSet'))
export class BikeWithSetDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('velo.shop.BikeSet')
  set!: BikeSetDto;
}

/** A bike with its set as the handler builds it. */
export interface BikeWithSet {
  id: string;
  name: string;
  set: { name: string; bikes: BikeWithSet[] };
}
