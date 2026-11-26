import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import type { BookOrder, CustomerRecord } from '@leyyo/nest-vs-leyyo-shared';
import { Customer, Order } from './order.models.ts';
import { OrderStore } from './order-store.ts';

/** The customer of an order, the way the field resolver chapter writes it: one read per order. */
@Resolver(() => Order)
export class CustomerFieldResolver {
  constructor(private readonly _store: OrderStore) {}

  /** Reads the customer of one order. */
  @ResolveField(() => Customer)
  customer(@Parent() order: BookOrder): CustomerRecord | undefined {
    this._store.stats.customerResolverCalls++;
    return this._store.readCustomer(order.customerId);
  }
}
