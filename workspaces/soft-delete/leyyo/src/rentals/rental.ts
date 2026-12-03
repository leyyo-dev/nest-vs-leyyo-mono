import { Field } from '@leyyo/core';
import { Entity, Relation } from '@leyyo/entity';
import { Bike } from '../bikes/bike.ts';
import { FQN } from '../shop/namespace.ts';

/** A rental of a bike to a customer. */
@Entity(FQN.of('Rental'))
export class Rental {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  customer!: string;
  @Field('object')
  @Relation(() => Bike, { mode: 'current' })
  bike!: { id: string };
}
