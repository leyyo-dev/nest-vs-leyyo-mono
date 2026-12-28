import { errorI18n, Injectable, OnBootstrap, pipeline, registry } from '@leyyo/core';
import { CallerLanguage } from '@leyyo/caller-language';

/** The Turkish error texts, by the name of the error. */
const TURKISH = new Map([
  ['OutOfStockError', '{{sku}} ürününden yalnızca {{available}} adet kaldı'],
  ['SkuNotFoundError', '{{sku}} ürünü satılmıyor'],
]);

/** The error texts of the inventory service in Turkish; a call takes its language from its caller. */
@Injectable()
export class TextsSetup {
  /** Sets the error texts and reads `Accept-Language` of every call. */
  @OnBootstrap()
  attach(): void {
    errorI18n.use({
      text: (key, locale) => (locale === 'tr' ? TURKISH.get(key) : undefined),
    });
    pipeline.use(registry.get(CallerLanguage));
  }
}
