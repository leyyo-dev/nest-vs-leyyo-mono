// The stock service, contract "moved".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './server/moved/stock.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
