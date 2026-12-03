// The entry point without a security provider: every route it serves is `@Public()`, and it does
// not start.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/store.ts';
import './bikes/bike.repo.ts';
import './bikes/bike.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
