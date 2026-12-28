import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from './leyyo/namespace.ts';

/** A bike as the shop shows it. */
@Fqn(FQN.of('Bike'))
export class BikeDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.PlainText')
  category!: string;
  @Field('boolean')
  isElectric!: boolean;
  @Field('boolean')
  inStock!: boolean;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}

/** `GET /bikes/:id`. */
export class BikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}
