import { callLanguage, Injectable } from '@leyyo/core';
import { texts } from '@leyyo/common-i18n';
import type { StockLine } from './stock.ts';

/** The root of the shop's own texts about its stock in `assets/i18n`. */
const ROOT = 'velo.shop.StockNote';

/** What a caller reads about a bike, each text in the language of the call. */
export interface StockNote {
  readonly locale: string;
  readonly left: string;
  readonly price: string;
  readonly restock: string;
  readonly delivery: string;
}

/**
 * Writes the texts about a bike. Nobody hands it the language: `texts.show` and `callLanguage`
 * read the language of the running call. `show` is the read of a text for a person: a text no
 * language of the chain has is that of the default language, with a warning (since
 * `@leyyo/common-i18n` 2.0.63; `find` would give `undefined`, nvl-1033).
 */
@Injectable()
export class StockNotes {
  /** The note of a bike, every text in the language of the call or the default one. */
  of(line: StockLine): StockNote {
    const locale = callLanguage.locale;
    // Leyyo has no plural forms: the form is a variation of the key, picked with `Intl`.
    const form = new Intl.PluralRules(locale).select(line.available);
    const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
    const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
    return {
      locale,
      left: texts.show(ROOT, `left#${form}`, { params: { count: line.available } }),
      price: texts.show(ROOT, 'price', { params: { price: price.format(line.price) } }),
      restock: texts.show(ROOT, 'restock', { params: { day: day.format(line.restockOn) } }),
      delivery: texts.show(ROOT, 'delivery'),
    };
  }
}
