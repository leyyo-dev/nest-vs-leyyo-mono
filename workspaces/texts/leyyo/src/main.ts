// The shop that answers in the caller's language: the texts of `src/assets/i18n`, read by
// `@leyyo/common-i18n` (importing it makes it the error text source), and the language of each
// call from `Accept-Language` by `@leyyo/caller-language`.
import './shop/guard.ts';
import '@leyyo/common-i18n';
import './shop/app-setup.service.ts';
import './orders/orders.controller.ts';
import './stock/stock.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
