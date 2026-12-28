// The entry point: `npm start` (`node dist/main.js`). The shop's routes for the output and route
// scenarios, on the HTTP server of the shared setup.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './bikes.controller.ts';
import './branches.controller.ts';
import './customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
