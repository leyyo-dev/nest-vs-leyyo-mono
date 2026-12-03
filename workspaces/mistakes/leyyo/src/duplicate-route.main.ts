// Mistake 5: one route declared twice.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './duplicate-route/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
