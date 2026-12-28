// The entry point: `npm start` (`node dist/main.js`). The shop's routes for the generic pages and
// the interface DTOs, on the HTTP server of the setup.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './bikes.controller.ts';
import './customers.controller.ts';
import './listings.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
