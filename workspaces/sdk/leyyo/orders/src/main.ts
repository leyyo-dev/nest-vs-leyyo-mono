// The orders service: it calls the inventory service at `INVENTORY_REMOTE_BASE_URL` through the SDK.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/language-setup.service.ts';
import './client/http-client-setup.service.ts';
import './orders/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
