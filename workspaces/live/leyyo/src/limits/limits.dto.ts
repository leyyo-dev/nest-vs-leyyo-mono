import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What `GET /limits` answers. */
@Fqn(FQN.of('Limits'))
export class LimitsDto {
  @Field('leyyo.core.Integer')
  maxItems!: number;
  @Field('leyyo.core.Integer')
  maxWeightKg!: number;
  @Field('leyyo.core.Integer')
  maxParcels!: number;
  @Field('leyyo.core.PlainText')
  region!: string;
  @Field('leyyo.core.PlainText[]')
  heard!: string[];
}
