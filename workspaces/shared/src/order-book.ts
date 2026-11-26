import { ShopData } from './shop-data.ts';
import type { CustomerRecord } from './types.ts';

/** An order of the GraphQL topic: a customer, a total and a note only the staff may read. */
export interface BookOrder {
  readonly id: string;
  readonly customerId: string;
  readonly totalCents: number;
  readonly internalNote: string;
}

/** How often the store and the resolvers were asked, since the last reset. */
export interface BookStats {
  /** Reads of the order list. */
  orderReads: number;
  /** Reads of customers: one per `findCustomer`, one per `findCustomers` whatever its size. */
  customerReads: number;
  /** Calls of the `customer` field's resolver, counted by the resolver itself. */
  customerResolverCalls: number;
}

/** The number of orders of the N+1 scenario. */
const ORDER_COUNT = 50;

/**
 * The orders of the web shop for the GraphQL topic, and their customers, with a counter of every
 * read, so a scenario can count the store reads and the resolver calls of one query. Both
 * applications extend it with their framework's `@Injectable()`.
 */
export class OrderBook extends ShopData {
  /** The counters; `reset` sets them back to zero. */
  readonly stats: BookStats = { orderReads: 0, customerReads: 0, customerResolverCalls: 0 };
  private readonly _bookOrders: readonly BookOrder[] = Array.from(
    { length: ORDER_COUNT },
    (_, i) => ({
      id: `order-${String(i + 1).padStart(6, '0')}`,
      customerId: i % 2 === 0 ? 'zofia-wojcik' : 'jurgen-weissenborn',
      totalCents: 79_900 * ((i % 3) + 1),
      internalNote: `margin note ${String(i + 1)}`,
    }),
  );

  /** Every order: one read. */
  orderList(): readonly BookOrder[] {
    this.stats.orderReads++;
    return this._bookOrders;
  }

  /** One order by its id: one read. */
  findOrder(id: string): BookOrder | undefined {
    this.stats.orderReads++;
    return this._bookOrders.find((o) => o.id === id);
  }

  /** One customer: one read, as a repository's `findById` is one query. */
  readCustomer(id: string): CustomerRecord | undefined {
    this.stats.customerReads++;
    return this.findCustomer(id);
  }

  /** Several customers at once: one read, as a repository's `findByIds` is one query. */
  readCustomers(ids: readonly string[]): (CustomerRecord | undefined)[] {
    this.stats.customerReads++;
    return ids.map((id) => this.findCustomer(id));
  }

  /** Sets the counters back to zero. */
  reset(): void {
    this.stats.orderReads = 0;
    this.stats.customerReads = 0;
    this.stats.customerResolverCalls = 0;
  }
}
