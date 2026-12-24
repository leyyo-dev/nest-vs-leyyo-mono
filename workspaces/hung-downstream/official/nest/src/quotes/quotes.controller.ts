import { Controller, Get, Param } from '@nestjs/common';
import { WarehouseClient } from '../warehouse/warehouse.client.ts';
import type { Quote } from './quote.ts';

/** Quotes that ask the warehouse: one route per protection. */
@Controller('quotes')
export class QuotesController {
  constructor(private readonly warehouse: WarehouseClient) {}

  /** With retries and no time limit: the preset forgot it. */
  @Get('none/:sku')
  async none(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockForgotten(sku);
    return { sku, available };
  }

  /** With a time limit. */
  @Get('timeout/:sku')
  async timeout(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockLimited(sku);
    return { sku, available };
  }

  /** With a time limit and retries. */
  @Get('retry/:sku')
  async retry(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockRetried(sku);
    return { sku, available };
  }

  /** With a time limit, retries and a circuit breaker. */
  @Get('breaker/:sku')
  async breaker(@Param('sku') sku: string): Promise<Quote> {
    const { available } = await this.warehouse.stockGuarded(sku);
    return { sku, available };
  }
}
