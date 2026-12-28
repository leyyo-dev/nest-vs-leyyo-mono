import { callLanguage, Injectable } from '@leyyo/core';
import { i18n } from '@leyyo/common-i18n';
import type { StockLine } from './stock.ts';
import { FQN } from '../shop/namespace.ts';

/** The root of the shop's own texts about its stock in `assets/i18n`. */
const ROOT = FQN.of('StockNote');

/** What a caller reads about a bike, each text in the language of the call. */
export interface StockNote {
  readonly locale: string;
  readonly left: string;
  readonly price: string;
  readonly restock: string;
  readonly delivery: string;
}

/**
 * Writes the texts about a bike. Nobody hands it the language: `i18n.show` and `callLanguage`
 * read the language of the running call. `show` is the read of a text for a person: a text no
 * language of the chain has is that of the default language, with a warning (since
 * `@leyyo/common-i18n` 2.0.63; `find` would give `undefined`, nvl-1033).
 */
@Injectable()
export class StockNotes {
  /** The note of a bike, every text in the language of the call or the default one. */
  of(line: StockLine): StockNote {
    const locale = callLanguage.locale;
    const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
    const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
    return {
      locale,
      left: i18n.show(ROOT, 'left', { params: { count: line.available } }),
      price: i18n.show(ROOT, 'price', { params: { price: price.format(line.price) } }),
      restock: i18n.show(ROOT, 'restock', { params: { day: day.format(line.restockOn) } }),
      delivery: i18n.show(ROOT, 'delivery'),
    };
  }
}
