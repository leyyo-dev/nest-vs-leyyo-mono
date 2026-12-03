// A regional inventory, a third service between a caller and the central inventory: it serves
// the contract of the SDK and calls the central inventory at `UPSTREAM_BASE_URL` through it.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/language-setup.service.ts';
import './client/http-client-setup.service.ts';
import './regional/regional.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
