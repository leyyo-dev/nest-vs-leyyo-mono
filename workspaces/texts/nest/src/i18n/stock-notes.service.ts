import { Injectable, Logger } from '@nestjs/common';
import { I18nContext, I18nService } from 'nestjs-i18n';
import type { StockLine } from '../stock/stock.ts';

/** What a caller reads about a bike, each text in the language of the request. */
export interface StockNote {
  readonly locale: string;
  readonly left: string;
  readonly price: string;
  readonly restock: string;
  readonly delivery: string;
}

/**
 * Writes the texts about a bike. Nobody hands it the language: `I18nContext.current()` of
 * nestjs-i18n answers the language of the running request.
 */
@Injectable()
export class StockNotesService {
  constructor(private readonly i18n: I18nService) {
    new Logger(StockNotesService.name).log('created');
  }

  /** The note of a bike. */
  of(line: StockLine): StockNote {
    const lang = I18nContext.current()?.lang ?? 'en';
    const price = new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' });
    const day = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' });
    return {
      locale: lang,
      left: this.i18n.t('stock.LEFT', { lang, args: { count: line.available } }),
      price: this.i18n.t('stock.PRICE', { lang, args: { price: price.format(line.price) } }),
      restock: this.i18n.t('stock.RESTOCK', { lang, args: { day: day.format(line.restockOn) } }),
      delivery: this.i18n.t('stock.DELIVERY', { lang }),
    };
  }
}
