import { Args, Query, Resolver } from '@nestjs/graphql';
import { Order, type OrderRecord } from '../shop/order.model.ts';
import { OrderService } from './order.service.ts';

/** The orders of the shop over GraphQL; the middleware of nestjs-cls runs for its request too. */
@Resolver(() => Order)
export class OrderResolver {
  constructor(private readonly orders: OrderService) {}

  /** Where an order is. */
  @Query(() => Order)
  order(@Args('sku') sku: string): OrderRecord {
    return this.orders.find(sku, 'orders.graphql');
  }
}
