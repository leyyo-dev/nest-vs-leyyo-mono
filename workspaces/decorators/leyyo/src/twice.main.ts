// Mistake 3: `@Report` twice on one method.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/orders.service.ts';
import './shop/refunds.service.ts';
import './shop/stock.service.ts';
import './twice/invoices.service.ts';
import './lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
