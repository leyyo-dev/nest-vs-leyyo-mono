import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from './leyyo/namespace.ts';

/** `POST /bikes`: a new bike. */
@Fqn(FQN.of('NewBike'))
export class NewBikeDto {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
  @Field('leyyo.core.PlainText')
  frameNo!: string;
  @Field('leyyo.core.Email')
  ownerEmail!: string;
}

/** `PATCH /bikes/:id`: the fields of a bike that change. */
@Fqn(FQN.of('BikeChanges'))
export class BikeChangesDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText | undefined')
  model?: string;
  @Field('leyyo.core.Integer | undefined')
  price?: number;
  @Field('leyyo.core.PlainText | undefined')
  frameNo?: string;
  @Field('leyyo.core.Email | undefined')
  ownerEmail?: string;
}

/** A bike named by its id in the path. */
@Fqn(FQN.of('BikeId'))
export class BikeIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}

/** `POST /later/discounts`: a new price for every bike of a model. */
@Fqn(FQN.of('Discount'))
export class DiscountDto {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  price!: number;
}

/** `POST /later/swaps`: two bikes that swap their prices. */
@Fqn(FQN.of('Swap'))
export class SwapDto {
  @Field('leyyo.core.PlainText')
  first!: string;
  @Field('leyyo.core.PlainText')
  second!: string;
}
