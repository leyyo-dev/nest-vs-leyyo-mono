import { Controller, Get, Param } from '@nestjs/common';
import { CommunityWarehouseClient } from '../warehouse/community-warehouse.client.ts';
import type { Quote } from './quote.ts';

/** Quotes that ask the warehouse through axios-retry and opossum. */
@Controller('quotes')
export class CommunityQuotesController {
  constructor(private readonly warehouse: CommunityWarehouseClient) {}

  /** axios-retry with its defaults. */
  @Get('retry-default/:sku')
  async retryDefault(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockRetriedByDefault(sku);
    return { sku, available };
  }

  /** axios-retry told to try a timeout again. */
  @Get('retry/:sku')
  async retry(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockRetried(sku);
    return { sku, available };
  }

  /** The time limit, the tries and the opossum breaker. */
  @Get('breaker/:sku')
  async breaker(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockGuarded(sku);
    return { sku, available };
  }

  /** The same breaker without the mapping of its error. */
  @Get('breaker-raw/:sku')
  async breakerRaw(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockGuardedRaw(sku);
    return { sku, available };
  }

  /** A breaker whose own time limit is the only one. */
  @Get('breaker-only/:sku')
  async breakerOnly(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockByBreakerOnly(sku);
    return { sku, available };
  }
}
