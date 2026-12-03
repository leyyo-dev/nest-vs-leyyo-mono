// The entry point: `npm start` (`node dist/main.js`). Three entities on one CRUD rule.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './bikes/bikes.controller.ts';
import './customers/customers.controller.ts';
import './rentals/rentals.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
