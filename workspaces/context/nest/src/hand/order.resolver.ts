import { Args, Context, Query, Resolver } from '@nestjs/graphql';
import { Order, type OrderRecord } from '../shop/order.model.ts';
import type { ShopRequest } from '../shop/shop-request.ts';
import { contextOf } from './context-of.ts';
import { OrderService } from './order.service.ts';

/** The orders of the shop over GraphQL. */
@Resolver(() => Order)
export class OrderResolver {
  constructor(private readonly orders: OrderService) {}

  /** Where an order is; the request comes from the GraphQL context. */
  @Query(() => Order)
  order(@Args('sku') sku: string, @Context() context: { req: ShopRequest }): OrderRecord {
    return this.orders.find(sku, 'orders.graphql', contextOf(context.req));
  }
}
