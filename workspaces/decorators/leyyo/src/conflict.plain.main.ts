// Mistake 2 on a class that carries no class decorator: only its method is decorated.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/orders.service.ts';
import './shop/refunds.service.ts';
import './shop/stock.service.ts';
import './conflict-plain/invoice-printer.ts';
import './lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
