import { Inject, Injectable, Logger, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { StockLine } from '../stock/stock.ts';
import { languageOf, type LanguageRequest } from './language.ts';
import { TextsService } from './texts.service.ts';

/** What a caller reads about a bike, each text in the language of the request. */
export interface StockNote {
  readonly locale: string;
  readonly left: string;
  readonly price: string;
  readonly restock: string;
  readonly delivery: string;
}

/**
 * Writes the texts about a bike. Nobody hands it the language: it is request-scoped and injects
 * the request, the documented way to reach it from a provider.
 */
@Injectable({ scope: Scope.REQUEST })
export class StockNotesService {
  constructor(
    @Inject(REQUEST) private readonly request: LanguageRequest,
    private readonly texts: TextsService,
  ) {
    new Logger(StockNotesService.name).log('created');
  }

  /** The note of a bike. */
  of(line: StockLine): StockNote {
    const locale = languageOf(this.request);
    const form = new Intl.PluralRules(locale).select(line.available);
    const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
    const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
    return {
      locale,
      left: this.texts.t(locale, `stock.left.${form}`, { count: line.available }),
      price: this.texts.t(locale, 'stock.price', { price: price.format(line.price) }),
      restock: this.texts.t(locale, 'stock.restock', { day: day.format(line.restockOn) }),
      delivery: this.texts.t(locale, 'stock.delivery'),
    };
  }
}
