// The entry point: the shop gives the price list a function, as NestJS's `forRoot({ round })`.
import './app-setup.service.ts';
import './rounding.controller.ts';
import { container, lifecycle } from '@leyyo/core';
import { PRICE_ROUNDING } from '@leyyo/nest-vs-leyyo-options-prices-leyyo';

container.provide(PRICE_ROUNDING, { useValue: Math.ceil });

await lifecycle.start();
