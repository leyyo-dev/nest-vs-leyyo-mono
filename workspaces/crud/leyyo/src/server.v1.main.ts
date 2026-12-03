// The bike service as first written: `Bike` with `model` and `price`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './v1/server/bike.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
