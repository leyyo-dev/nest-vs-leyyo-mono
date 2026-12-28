import { Field } from '@leyyo/core';
import { Entity, Filterable } from '@leyyo/entity';
import { FQN } from './leyyo/namespace.ts';

/** A bike of one shop: every read and write stays inside the `tenant` of the call. */
@Entity(FQN.of('Bike'), { isolation: ['tenant'], mode: 'current' })
export class Bike {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  @Filterable()
  price!: number;
}
