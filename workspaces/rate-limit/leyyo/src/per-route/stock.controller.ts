import { RateLimit } from '@leyyo/caller-limit';
import { Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { StockDto, StockQueryDto } from '../shop/stock.dto.ts';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop, with the limit of the route itself, over HTTP. */
@Controller({ path: '/stock' })
@Public()
export class StockController {
  /** Whether a bike is in stock. */
  @Get('/:bikeId')
  @RateLimit({ points: 5, windowMs: 10_000 })
  @Input(StockQueryDto)
  @Output(StockDto)
  read(input: StockQueryDto): StockRecord {
    return { bikeId: input.bikeId, isInStock: true };
  }
}
