import { HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { STOCK } from '../stock/stock.ts';
import { ShopException } from './shop.exception.ts';
import { StockNotesService, type StockNote } from './stock-notes.service.ts';

/** The stock of the shop. */
@Injectable()
export class StockService {
  private readonly logger = new Logger('Stock');

  constructor(private readonly notes: StockNotesService) {
    this.logger.log('created');
  }

  /** Takes bikes out of the stock, or refuses with what is left. */
  reserve(sku: string, quantity: number): void {
    const available = STOCK[sku]?.available ?? 0;
    if (quantity > available) {
      const error = new ShopException(
        'errors.out-of-stock',
        { sku, available },
        HttpStatus.CONFLICT,
      );
      this.logger.warn(error.message);
      throw error;
    }
  }

  /** The note of a bike, written one service further down. */
  noteOf(sku: string): StockNote {
    const line = STOCK[sku];
    if (line === undefined) {
      throw new NotFoundException();
    }
    return this.notes.of(line);
  }
}
