import { Injectable, Logger } from '@nestjs/common';
import { I18nContext, I18nService } from '@nestjs/i18n';
import type { StockLine } from './stock/stock.ts';

/** What a caller reads about a bike, each text in the language of the request. */
export interface StockNote {
  readonly locale: string;
  readonly left: string;
  readonly price: string;
  readonly restock: string;
  readonly delivery: string;
}

/**
 * Writes the texts about a bike. Nobody hands it the language: `I18nService` translates and
 * formats in the locale of the running request, and `I18nContext` names it.
 */
@Injectable()
export class StockNotesService {
  constructor(
    private readonly i18n: I18nService,
    private readonly context: I18nContext,
  ) {
    new Logger(StockNotesService.name).log('created');
  }

  /** The note of a bike. */
  of(line: StockLine): StockNote {
    const price = this.i18n.formatNumber(line.price, { style: 'currency', currency: 'EUR' });
    const day = this.i18n.formatDate(line.restockOn, { dateStyle: 'long', timeZone: 'UTC' });
    return {
      locale: this.context.locale,
      left: this.i18n.t('stock.left', { args: { count: line.available } }),
      price: this.i18n.t('stock.price', { args: { price } }),
      restock: this.i18n.t('stock.restock', { args: { day } }),
      delivery: this.i18n.t('stock.delivery'),
    };
  }
}
