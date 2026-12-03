import { RateLimit } from '@leyyo/caller-limit';
import { Input, Output } from '@leyyo/core';
import { GraphqlQuery, GraphqlResolver } from '@leyyo/graphql';
import { Public } from '@leyyo/security';
import { StockDto, StockQueryDto } from '../shop/stock.dto.ts';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop, with the limit of the route itself, over GraphQL. */
@GraphqlResolver(StockDto)
export class StockResolver {
  /** Whether a bike is in stock. */
  @GraphqlQuery()
  @Public()
  @RateLimit({ points: 5, windowMs: 10_000 })
  @Input(StockQueryDto)
  @Output(StockDto)
  stock(input: StockQueryDto): StockRecord {
    return { bikeId: input.bikeId, isInStock: true };
  }
}
