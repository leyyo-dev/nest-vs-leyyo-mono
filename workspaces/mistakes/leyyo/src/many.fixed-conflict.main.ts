// The five mistakes with the conflict fixed.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './many/fixed-conflict/shop.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
