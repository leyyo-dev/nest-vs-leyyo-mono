import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** A bike as the shelf keeps it. */
export interface Bike {
  readonly id: number;
  readonly name: string;
  readonly category: string;
  readonly priceCents: number;
}

/** `GET /bikes/:bikeId`: the bike to read. */
export class BikeIdInput {
  @Path()
  @Field('leyyo.core.Integer')
  bikeId!: number;
}

/** `POST /bikes`: a bike to put on the shelf. */
@Fqn(FQN.of('NewBike'))
export class NewBikeDto {
  @Field('leyyo.core.PlainText<{ min: 1, max: 60 }>')
  name!: string;
  @Field('leyyo.core.PlainText<{ min: 1, max: 20 }>')
  category!: string;
  @Field('leyyo.core.Integer<{ min: 1, max: 10000000 }>')
  priceCents!: number;
}

/** A bike of the shop. */
@Fqn(FQN.of('Bike'))
export class BikeDto implements Bike {
  @Field('leyyo.core.Integer')
  id!: number;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.PlainText')
  category!: string;
  @Field('leyyo.core.Integer')
  priceCents!: number;
}
