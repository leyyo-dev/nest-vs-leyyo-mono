// Case 1, as first written: two services in two files, each takes the other with `@Inject`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './two-services/naive/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
