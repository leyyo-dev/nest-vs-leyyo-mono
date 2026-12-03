import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A part to fit on the bike, which may hold a part of its own. */
@Fqn(FQN.of('Part'))
export class PartDto {
  @Field('leyyo.core.PlainText | undefined')
  name?: string;
  @Field('velo.shop.Part | undefined')
  part?: PartDto;
}

/**
 * `POST /orders`: a bike, tags for the workshop, free options of the customer and a part to fit.
 */
@Fqn(FQN.of('NewOrder'))
export class NewOrderDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.PlainText[] | undefined')
  tags?: string[];
  @Field('Record<string, unknown> | undefined')
  options?: Record<string, unknown>;
  @Field('velo.shop.Part | undefined')
  part?: PartDto;
}

/** What the handler of a new order returns. */
export interface PlacedOrder {
  readonly bikeId: string;
  readonly tagCount: number;
  readonly optionCount: number;
  readonly partDepth: number;
}

/** A placed order: what the shop counted of it. */
@Fqn(FQN.of('PlacedOrder'))
export class PlacedOrderDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  tagCount!: number;
  @Field('leyyo.core.Integer')
  optionCount!: number;
  @Field('leyyo.core.Integer')
  partDepth!: number;
}
