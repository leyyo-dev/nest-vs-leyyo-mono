// The entry point: `npm start` (`node dist/main.js`). The shop's routes for the validation
// scenarios, on the HTTP server of the shared setup.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './bikes.controller.ts';
import './customers.controller.ts';
import './orders.controller.ts';
import './reviews.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
