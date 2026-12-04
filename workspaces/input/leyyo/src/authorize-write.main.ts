// The field rule on `role` and `fieldGuard.authorizeWrite` before the write: the way documented up
// to `@leyyo/security` 2.0.31; since 2.0.32 the rule is asked before the handler without the call.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/token-security.ts';
import './authorize-write/customers.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
