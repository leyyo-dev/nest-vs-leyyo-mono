// The entry point: the workshop tells its listeners of a booked repair through a local event
// (`@leyyo/app-events`); one listener always fails.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './repair-handlers.ts';
import './repairs.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
