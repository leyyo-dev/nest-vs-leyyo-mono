// The shape of the English texts, registered once: `I18nService.t()` then takes only keys that
// exist, as the "Type-safe keys" part of the documentation sets it up.
import type errors from './assets/i18n/en/errors.json';
import type stock from './assets/i18n/en/stock.json';
import type validation from './assets/i18n/en/validation.json';

/** The texts of the shop by namespace, one per file of `assets/i18n/en`. */
interface Translations {
  errors: typeof errors;
  stock: typeof stock;
  validation: typeof validation;
}

declare module '@nestjs/i18n' {
  interface I18nTypes {
    translations: Translations;
  }
}
