import { NotFoundException, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { Args, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import type { BookOrder } from '@leyyo/nest-vs-leyyo-shared';
import { Order } from './order.models.ts';
import { OrderStore } from './order-store.ts';
import { StaffGuard } from './staff.guard.ts';
import { WarehouseDownError } from './warehouse-down.error.ts';

/** The orders of the shop over GraphQL; the queries are open, the note is for the staff. */
@Resolver(() => Order)
export class OrdersResolver {
  constructor(private readonly _store: OrderStore) {}

  /** Every order. */
  @Query(() => [Order])
  orders(): readonly BookOrder[] {
    return this._store.orderList();
  }

  /** One order; `NotFoundException` when there is none, an expected 404. */
  @Query(() => Order)
  order(@Args('id') id: string): BookOrder {
    const order = this._store.findOrder(id);
    if (order === undefined) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    return order;
  }

  /** The report of the warehouse, whose service is down: a 5xx. */
  @Query(() => String)
  stockReport(): string {
    throw new ServiceUnavailableException('warehouse down');
  }

  /**
   * The same outage as the client of the warehouse throws it: an error that is no
   * `HttpException`, which the external exception filter logs (`ServiceUnavailableException` is
   * an `IntrinsicException`, which it does not).
   */
  @Query(() => String)
  stockReportDown(): string {
    throw new WarehouseDownError();
  }

  /** The note of an order, guarded per field as the documentation guards a resolver. */
  @ResolveField(() => String, { nullable: true })
  @UseGuards(StaffGuard)
  internalNote(@Parent() order: BookOrder): string {
    return order.internalNote;
  }
}
