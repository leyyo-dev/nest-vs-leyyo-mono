// The stock service, contract "renamed".
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './server/renamed/stock.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
