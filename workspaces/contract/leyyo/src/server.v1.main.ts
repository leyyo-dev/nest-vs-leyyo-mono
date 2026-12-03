// The stock service, contract "v1".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './server/v1/stock.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
