import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `GET /bikes/:bikeId`: the bike to read. */
export class BikeIdInput {
  @Path()
  @Field('leyyo.core.Integer')
  bikeId!: number;
}

/** A bike of the shop. */
@Fqn(FQN.of('Bike'))
export class BikeDto {
  @Field('leyyo.core.Integer')
  id!: number;
  @Field('leyyo.core.PlainText')
  name!: string;
}

/** A row of the table `bikes`. */
export interface Bike {
  readonly id: number;
  readonly name: string;
}
