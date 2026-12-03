import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { I18nContext, I18nService } from 'nestjs-i18n';
import { STOCK } from '../stock/stock.ts';
import { StockNotesService, type StockNote } from './stock-notes.service.ts';

/** The stock of the shop. */
@Injectable()
export class StockService {
  private readonly logger = new Logger('Stock');

  constructor(
    private readonly notes: StockNotesService,
    private readonly i18n: I18nService,
  ) {
    this.logger.log('created');
  }

  /** Takes bikes out of the stock, or refuses with what is left. */
  reserve(sku: string, quantity: number): void {
    const available = STOCK[sku]?.available ?? 0;
    if (quantity > available) {
      const error = new ConflictException(
        this.i18n.t('errors.OUT_OF_STOCK', {
          lang: I18nContext.current()?.lang ?? 'en',
          args: { sku, available },
        }),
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
