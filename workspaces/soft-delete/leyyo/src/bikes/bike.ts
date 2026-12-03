import { Field } from '@leyyo/core';
import { Entity, Filterable, InLookup, Unique } from '@leyyo/entity';
import { FQN } from '../shop/namespace.ts';

/** A bike of the shop. Nothing here asks for the soft delete: an entity has a trash by default. */
@Entity(FQN.of('Bike'))
export class Bike {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  @Unique()
  sku!: string;
  @Field('leyyo.core.PlainText')
  @InLookup('name')
  model!: string;
  @Field('leyyo.core.Integer')
  @Filterable()
  price!: number;
}
