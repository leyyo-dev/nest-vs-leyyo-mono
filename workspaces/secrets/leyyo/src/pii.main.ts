// Personal data: a customer record whose email, phone and tax number are marked `@Pii`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './pii/customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
