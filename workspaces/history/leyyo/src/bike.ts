import { Field, Pii } from '@leyyo/core';
import { Entity, Filterable, IgnoreHistory, Unique } from '@leyyo/entity';
import { FQN } from './leyyo/namespace.ts';

/**
 * A bike of the shop. The values of every declared field go into the events of its record;
 * `@IgnoreHistory` keeps the frame number out, so its changes are named without their values.
 */
@Entity(FQN.of('Bike'))
export class Bike {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  @Filterable()
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.PlainText')
  @Unique()
  @IgnoreHistory()
  frameNo!: string;
  @Field('leyyo.core.Email')
  @Pii()
  ownerEmail!: string;
}
