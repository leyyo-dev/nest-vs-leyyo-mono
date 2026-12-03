import { Field } from '@leyyo/core';
import { Entity } from '@leyyo/entity';
import { FQN } from '../shop/namespace.ts';

/** A bike as an entity: the repository keeps its `_revision` and moves it on with every write. */
@Entity(FQN.of('Bike'), { softDelete: false })
export class Bike {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  stock!: number;
  @Field('leyyo.core.Integer')
  price!: number;
}
