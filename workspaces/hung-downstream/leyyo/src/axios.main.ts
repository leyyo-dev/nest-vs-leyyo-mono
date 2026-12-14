// The quote desk of `main.ts`, with the outgoing requests sent through axios on `node:http`
// (`@leyyo/http-axios`) instead of Node's `fetch`: the same routes, clients and protections.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './warehouse/axios-client-setup.service.ts';
import './quotes/quotes.controller.ts';
import './quotes/reservations.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
