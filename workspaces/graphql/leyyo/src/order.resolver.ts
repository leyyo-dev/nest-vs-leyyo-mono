import {
  Inject,
  Input,
  NoInput,
  NotFoundError,
  Output,
  ServiceUnavailableError,
  type HandlerContext,
} from '@leyyo/core';
import { GraphqlField, GraphqlQuery, GraphqlResolver, graphqlEngine } from '@leyyo/graphql';
import { Authenticate, Public } from '@leyyo/security';
import type { BookOrder, CustomerRecord } from '@leyyo/nest-vs-leyyo-shared';
import { OrderDto, OrderIdDto } from './order.dto.ts';
import { OrderStore } from './order-store.ts';

/**
 * The orders of the shop over GraphQL: public queries, one for a signed-in caller, and a note on
 * every order that only the staff may read (`@CanView` on `OrderDto`).
 */
@GraphqlResolver(OrderDto)
export class OrderResolver {
  @Inject(OrderStore)
  private accessor _store!: OrderStore;

  /** Every order, for anyone. */
  @GraphqlQuery()
  @Public()
  @Output('velo.shop.Order[]')
  orders(): readonly BookOrder[] {
    return this._store.orderList();
  }

  /** Every order, for a signed-in caller: the operation runs the app's security. */
  @GraphqlQuery()
  @Authenticate()
  @Output('velo.shop.Order[]')
  signedOrders(): readonly BookOrder[] {
    return this._store.orderList();
  }

  /** One order; `NotFoundError` when there is none, an expected 404. */
  @GraphqlQuery()
  @Public()
  @Input(OrderIdDto)
  @Output(OrderDto)
  order(input: OrderIdDto): BookOrder {
    const order = this._store.findOrder(input.id);
    if (order === undefined) {
      throw new NotFoundError({ entity: 'order', id: input.id });
    }
    return order;
  }

  /** The report of the warehouse, whose service is down: a 5xx. */
  @GraphqlQuery()
  @Public()
  @NoInput()
  @Output('leyyo.core.PlainText')
  stockReport(): string {
    throw new ServiceUnavailableError({ service: 'warehouse' });
  }

  /** The customer of every order the query asks for, in one call and one read (a batch field). */
  @GraphqlField({ isBatch: true })
  @Public()
  @NoInput()
  @Output('velo.shop.Customer[]')
  customer(_input: undefined, ctx: HandlerContext): (CustomerRecord | undefined)[] {
    this._store.stats.customerResolverCalls++;
    const orders = graphqlEngine.parentsOf(ctx) as BookOrder[];
    return this._store.readCustomers(orders.map((o) => o.customerId));
  }
}
