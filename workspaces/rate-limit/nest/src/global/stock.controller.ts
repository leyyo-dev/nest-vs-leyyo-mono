import { Controller, Get, Param } from '@nestjs/common';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop over HTTP; the module binds the guard. */
@Controller('stock')
export class StockController {
  /** Whether a bike is in stock. */
  @Get(':bikeId')
  read(@Param('bikeId') bikeId: string): StockRecord {
    return { bikeId, isInStock: true };
  }
}
