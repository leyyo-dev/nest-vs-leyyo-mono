// The documented way: the field rule on `role` and `fieldGuard.authorizeWrite` before the write.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/token-security.ts';
import './authorize-write/customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
