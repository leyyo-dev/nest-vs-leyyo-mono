// The entry point: one controller, one service asked for by its class and one price list asked
// for by a token.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './bikes.controller.ts';
import { container, lifecycle } from '@leyyo/core';
import { PRICE_LIST, type PriceList } from './price-list.ts';
import { StaticPriceList } from './static-price-list.ts';

container.provide<PriceList>(PRICE_LIST, { useClass: StaticPriceList });

await lifecycle.start();
