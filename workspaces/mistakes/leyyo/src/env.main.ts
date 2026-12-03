// Mistake 6: the shop reads `SHOP_CURRENCY` (required) and `SHOP_MAX_ITEMS` (an integer); the run leaves one out or sets it wrong.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './env/shop.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
