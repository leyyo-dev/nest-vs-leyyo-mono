import {
  errorTexts,
  Injectable,
  MapErrorTextSource,
  OnBootstrap,
  pipeline,
  registry,
} from '@leyyo/core';
import { CallerLanguage } from '@leyyo/caller-language';

/** The error texts of the inventory service in Turkish; a call takes its language from its caller. */
@Injectable()
export class TextsSetup {
  /** Sets the error texts and reads `Accept-Language` of every call. */
  @OnBootstrap()
  attach(): void {
    errorTexts.use(
      new MapErrorTextSource({
        tr: {
          OutOfStockError: '{{sku}} ürününden yalnızca {{available}} adet kaldı',
          SkuNotFoundError: '{{sku}} ürünü satılmıyor',
        },
      }),
    );
    pipeline.use(registry.get(CallerLanguage));
  }
}
