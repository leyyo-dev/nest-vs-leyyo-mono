import { Inject, Input, Output } from '@leyyo/core';
import { GraphqlQuery, GraphqlResolver } from '@leyyo/graphql';
import { Public } from '@leyyo/security';
import { OrderQueryDto } from './order-query.dto.ts';
import { OrderDto, type Order } from './order.dto.ts';
import { OrderService } from './order.service.ts';

/** The orders of the shop over GraphQL. */
@GraphqlResolver(OrderDto)
export class OrderResolver {
  @Inject(OrderService)
  private accessor _orders!: OrderService;

  /** Where an order is. */
  @GraphqlQuery()
  @Public()
  @Input(OrderQueryDto)
  @Output(OrderDto)
  order(input: OrderQueryDto): Order {
    return this._orders.find(input.sku, 'orders.graphql');
  }
}
