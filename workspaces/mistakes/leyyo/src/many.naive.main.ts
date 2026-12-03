// Five mistakes at once: three wrong keys of the environment (given by the run), a service that is not registered and two decorators in conflict.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './many/naive/shop.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
