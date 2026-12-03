import { UseGuards } from '@nestjs/common';
import { Args, Query, Resolver } from '@nestjs/graphql';
import { Stock } from '../shop/stock.model.ts';
import type { StockRecord } from '../shop/stock-record.ts';
import { GqlThrottlerGuard } from './gql-throttler.guard.ts';

/** The stock of the shop over GraphQL, behind the guard of the GraphQL section. */
@Resolver(() => Stock)
@UseGuards(GqlThrottlerGuard)
export class StockResolver {
  /** Whether a bike is in stock. */
  @Query(() => Stock)
  stock(@Args('bikeId') bikeId: string): StockRecord {
    return { bikeId, isInStock: true };
  }
}
