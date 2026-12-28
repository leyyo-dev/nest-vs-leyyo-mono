import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** A line of an order: a bike and how many. */
@Fqn(FQN.of('OrderLine'))
export class OrderLineDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  quantity!: number;
}

/** `POST /orders`: the lines are DTOs too, checked at their path with nothing more to write. */
export class NewOrderDto {
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('velo.shop.OrderLine[]')
  lines!: OrderLineDto[];
}

/** A placed order. */
export class OrderDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('velo.shop.OrderLine[]')
  lines!: OrderLineDto[];
  @Field('leyyo.core.Integer')
  totalCents!: number;
}
