import { Field, Pii } from '@leyyo/core';
import { Entity, Filterable, InHistory, Unique } from '@leyyo/entity';
import { FQN } from './namespace.ts';

/**
 * A bike of the shop. `@InHistory` puts the values of a field into the events of its record; the
 * frame number is left without it, so its changes are named without their values.
 */
@Entity(FQN.of('Bike'))
export class Bike {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  @Filterable()
  @InHistory()
  model!: string;
  @Field('leyyo.core.Integer')
  @InHistory()
  price!: number;
  @Field('leyyo.core.PlainText')
  @Unique()
  frameNo!: string;
  @Field('leyyo.core.Email')
  @Pii()
  @InHistory()
  ownerEmail!: string;
}
