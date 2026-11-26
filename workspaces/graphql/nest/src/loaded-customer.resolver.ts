import { Context, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import type { BookOrder, CustomerRecord } from '@leyyo/nest-vs-leyyo-shared';
import type { Loaders } from './customer.loader.ts';
import { Customer, Order } from './order.models.ts';
import { OrderStore } from './order-store.ts';

/** The customer of an order through the request's DataLoader: one read for all the orders. */
@Resolver(() => Order)
export class LoadedCustomerFieldResolver {
  constructor(private readonly _store: OrderStore) {}

  /** Asks the loader for the customer of one order; the loader batches the ids. */
  @ResolveField(() => Customer)
  customer(
    @Parent() order: BookOrder,
    @Context('loaders') loaders: Loaders,
  ): Promise<CustomerRecord | undefined> {
    this._store.stats.customerResolverCalls++;
    return loaders.customer.load(order.customerId);
  }
}
