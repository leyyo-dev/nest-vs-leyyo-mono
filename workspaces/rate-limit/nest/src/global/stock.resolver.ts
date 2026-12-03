import { Args, Query, Resolver } from '@nestjs/graphql';
import { Stock } from '../shop/stock.model.ts';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop over GraphQL; the module binds the guard. */
@Resolver(() => Stock)
export class StockResolver {
  /** Whether a bike is in stock. */
  @Query(() => Stock)
  stock(@Args('bikeId') bikeId: string): StockRecord {
    return { bikeId, isInStock: true };
  }
}
