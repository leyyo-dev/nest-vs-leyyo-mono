// The shop with no mistake in it: `GET /bikes/:id`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './baseline/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
