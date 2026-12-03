// The same shop with `@leyyo/i18n-locale` attached: the languages the shop speaks are stated
// (`allowed`), so a caller that asks for another one runs in the default language, and a text
// falls back to the default language.
import './shop/guard.ts';
import '@leyyo/common-i18n';
import './shop/app-setup.service.ts';
import './orders/orders.controller.ts';
import './stock/stock.controller.ts';
import { lifecycle } from '@leyyo/core';
import { locales } from '@leyyo/i18n-locale';

locales.configure({ allowed: ['en', 'tr'] });
locales.attach();

await lifecycle.start();
