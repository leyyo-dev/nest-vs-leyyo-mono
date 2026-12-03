// The stock service, contract "required".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './server/required/stock.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
