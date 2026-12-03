// The entry point: `POST /orders/:id/confirm` for a manager, on the `node:http` server.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
