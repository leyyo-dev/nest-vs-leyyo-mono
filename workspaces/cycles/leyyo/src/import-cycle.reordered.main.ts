// Case 3, the same files loaded in the other order: something imports the payments first.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './import-cycle/naive/payments.service.ts';
import './import-cycle/naive/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
