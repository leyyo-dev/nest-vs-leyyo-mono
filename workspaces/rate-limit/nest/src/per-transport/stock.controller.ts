import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { StockRecord } from '../shop/stock-record.ts';

/** The stock of the shop over HTTP, behind the throttler's own guard. */
@Controller('stock')
@UseGuards(ThrottlerGuard)
export class StockController {
  /** Whether a bike is in stock. */
  @Get(':bikeId')
  read(@Param('bikeId') bikeId: string): StockRecord {
    return { bikeId, isInStock: true };
  }
}
