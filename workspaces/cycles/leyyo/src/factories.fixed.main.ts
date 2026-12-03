// Case 6, fixed as the error says: the factory of the gateway drops the ledger from its `deps` and
// reads it when it is used.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './factories/fixed/providers.ts';
import './factories/fixed/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
