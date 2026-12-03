// Case 4 has no counterpart: Leyyo has no modules. The same two services and the controller, in
// the same split (the controller asks both, the payments ask the orders), with nothing to declare.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './split/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
