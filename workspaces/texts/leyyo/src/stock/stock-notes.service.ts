import { callLanguage, Injectable } from '@leyyo/core';
import { texts } from '@leyyo/common-i18n';
import type { StockLine } from './stock.ts';

/** The root of the shop's own texts about its stock in `assets/i18n`. */
const ROOT = 'velo.shop.StockNote';

/** What a caller reads about a bike, each text in the language of the call. */
export interface StockNote {
  readonly locale: string;
  readonly left: string | undefined;
  readonly price: string | undefined;
  readonly restock: string | undefined;
  readonly delivery: string | undefined;
}

/**
 * Writes the texts about a bike. Nobody hands it the language: `texts.find` and `callLanguage`
 * read the language of the running call.
 */
@Injectable()
export class StockNotes {
  /** The note of a bike; a text no language of the chain has is `undefined`. */
  of(line: StockLine): StockNote {
    const locale = callLanguage.locale;
    // Leyyo has no plural forms: the form is a variation of the key, picked with `Intl`.
    const form = new Intl.PluralRules(locale).select(line.available);
    const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
    const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
    return {
      locale,
      left: texts.find(ROOT, `left#${form}`, { params: { count: line.available } }),
      price: texts.find(ROOT, 'price', { params: { price: price.format(line.price) } }),
      restock: texts.find(ROOT, 'restock', { params: { day: day.format(line.restockOn) } }),
      delivery: texts.find(ROOT, 'delivery'),
    };
  }
}
