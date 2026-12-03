import { Controller, Get, Param } from '@nestjs/common';
import type { StockNote } from './stock-notes.service.ts';
import { StockService } from './stock.service.ts';

/** The stock of the shop over HTTP. */
@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {}

  /** What is left of a bike, its price and the day more arrive, as texts. */
  @Get(':sku/note')
  note(@Param('sku') sku: string): StockNote {
    return this.stock.noteOf(sku);
  }
}
