// The stock service, contract "new-error".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './server/new-error/stock.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
