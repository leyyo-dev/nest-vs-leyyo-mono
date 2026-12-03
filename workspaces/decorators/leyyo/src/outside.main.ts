// Decorated classes that are no services: a plain class with `@Audited`, one with only `@Report` on a method.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/orders.service.ts';
import './shop/refunds.service.ts';
import './shop/stock.service.ts';
import './outside/price-list.ts';
import './outside/tour-guide.ts';
import './lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
